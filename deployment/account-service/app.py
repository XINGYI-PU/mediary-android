"""Account lifecycle adapter. Secrets stay on the server; never log payloads."""
import hashlib
import json
import os
import re
import sqlite3
import threading
import time
from contextlib import closing
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import urlencode, urlsplit, parse_qs
from urllib.request import Request, urlopen

from flask import Flask, jsonify, request


def mail_jobs(payload, templates, allowed_redirects):
    user, data = payload['user'], payload['email_data']
    action = data['email_action_type']
    if action not in ('signup', 'recovery', 'email_change'):
        raise ValueError('Unsupported email action')
    redirect = data['redirect_to']
    parsed = urlsplit(redirect)
    base = parsed._replace(query='', fragment='').geturl()
    query = parse_qs(parsed.query, keep_blank_values=True, strict_parsing=True)
    if (base not in allowed_redirects or parsed.fragment or
            any(k != 'sb_flow_id' or len(v) != 1 or not re.fullmatch(r'[a-f0-9]{32}', v[0]) for k, v in query.items())):
        raise ValueError('Redirect not allowed')
    template = int(templates[action])
    if template <= 0:
        raise ValueError('Template is not configured')
    if action == 'email_change':
        # Secure email change MUST stay enabled. Hash names are reversed in GoTrue.
        pairs = [(user['email'], data['token_hash_new']), (user['new_email'], data['token_hash'])]
    else:
        pairs = [(user['email'], data['token_hash'])]
    jobs = []
    for address, token in pairs:
        if not isinstance(address, str) or not re.fullmatch(r'[^\s@]+@[^\s@]+\.[^\s@]+', address) or not token:
            raise ValueError('Invalid recipient or token')
        confirmation = urlencode({'token': token, 'type': action, 'redirect_to': redirect})
        key = hashlib.sha256((action+'\0'+address+'\0'+token).encode()).hexdigest()
        jobs.append((address, template, confirmation, key))
    return jobs


def create_app(config, auth_call=None, send_mail=None, verify_hook=None):
    app = Flask(__name__)
    app.config['MAX_CONTENT_LENGTH'] = 32768
    lock = threading.Lock()
    database = config['state_db']
    with closing(sqlite3.connect(database)) as db, db:
        db.execute('CREATE TABLE IF NOT EXISTS sent (key TEXT PRIMARY KEY, at REAL NOT NULL)')
        db.execute('CREATE TABLE IF NOT EXISTS attempts (owner TEXT NOT NULL, at REAL NOT NULL)')

    if auth_call is None:
        def auth_call(method, path, token, body=None):
            req = Request(config['auth_url']+path, method=method,
                          headers={'apikey': config['service_role_key'], 'Authorization': 'Bearer '+token, 'Content-Type': 'application/json'},
                          data=None if body is None else json.dumps(body).encode())
            with urlopen(req, timeout=7) as response:
                raw = response.read()
                return json.loads(raw) if raw else {}

    if verify_hook is None:
        from standardwebhooks import Webhook
        secret = Path(config['hook_secret_file']).read_text().strip().removeprefix('v1,')
        verifier = Webhook(secret)
        def verify_hook(raw, headers):
            return verifier.verify(raw, headers)

    if send_mail is None:
        from tencentcloud.common import credential
        from tencentcloud.common.profile.client_profile import ClientProfile
        from tencentcloud.common.profile.http_profile import HttpProfile
        from tencentcloud.ses.v20201002 import ses_client, models
        secrets = json.loads(Path(config['ses_credentials_file']).read_text())
        profile = ClientProfile(httpProfile=HttpProfile(endpoint='ses.tencentcloudapi.com', reqTimeout=5))
        ses = ses_client.SesClient(credential.Credential(secrets['secretId'], secrets['secretKey']), 'ap-hongkong', profile)
        def send_mail(address, template, confirmation):
            message = models.SendEmailRequest()
            message.from_json_string(json.dumps({'FromEmailAddress': config['from_email'], 'Destination': [address],
                'Subject': 'Midiary 账号验证', 'Template': {'TemplateID': template, 'TemplateData': json.dumps({'confirmation_query': confirmation})}}))
            ses.SendEmail(message)

    @app.after_request
    def headers(response):
        response.headers['Cache-Control'] = 'no-store'
        origin = request.headers.get('Origin')
        if origin and origin in config.get('web_origins', []):
            response.headers['Access-Control-Allow-Origin'] = origin
            response.headers['Vary'] = 'Origin'
            response.headers['Access-Control-Allow-Headers'] = 'Authorization, Content-Type'
            response.headers['Access-Control-Allow-Methods'] = 'POST, OPTIONS'
        return response

    @app.get('/healthz')
    def health():
        return jsonify(ok=True)

    @app.post('/hooks/send-email')
    def hook():
        try:
            payload = verify_hook(request.get_data(), dict(request.headers))
        except Exception:
            return jsonify(error={'http_code': 401, 'message': 'Invalid webhook signature'}), 401
        try:
            jobs = mail_jobs(payload, config['templates'], config['allowed_redirects'])
        except (KeyError, ValueError, TypeError):
            return jsonify(error={'http_code': 400, 'message': 'Unsupported email request or configuration'}), 400
        try:
            # One worker; serialize delivery and remember each recipient independently.
            with lock, closing(sqlite3.connect(database)) as db, db:
                db.execute('DELETE FROM sent WHERE at < ?', (time.time()-7*86400,))
                for address, template, confirmation, key in jobs:
                    if db.execute('SELECT 1 FROM sent WHERE key=?', (key,)).fetchone():
                        continue
                    send_mail(address, template, confirmation)
                    db.execute('INSERT INTO sent VALUES (?,?)', (key, time.time()))
                    db.commit()
            return jsonify({})
        except Exception:
            return jsonify(error={'http_code': 503, 'message': 'Email delivery unavailable'}), 503

    @app.route('/account/delete', methods=['POST', 'OPTIONS'])
    def delete_account():
        if request.method == 'OPTIONS':
            return '', 204
        if request.headers.get('Origin') and request.headers['Origin'] not in config.get('web_origins', []):
            return jsonify(error='origin_not_allowed'), 403
        bearer = request.headers.get('Authorization', '')
        body = request.get_json(silent=True)
        if not bearer.startswith('Bearer ') or not isinstance(body, dict) or not isinstance(body.get('password'), str) or not 1 <= len(body['password']) <= 128:
            return jsonify(error='authentication_required'), 401
        fresh_token = None
        try:
            user = auth_call('GET', '/user', bearer[7:])
            owner = user.get('id', '')
            if not re.fullmatch(r'[0-9a-fA-F-]{36}', owner) or not user.get('email') or user.get('is_anonymous'):
                return jsonify(error='authentication_required'), 401
            with lock, closing(sqlite3.connect(database)) as db, db:
                now = time.time()
                db.execute('DELETE FROM attempts WHERE at < ?', (now-600,))
                if db.execute('SELECT count(*) FROM attempts WHERE owner=?', (owner,)).fetchone()[0] >= 5:
                    return jsonify(error='rate_limited'), 429
                db.execute('INSERT INTO attempts VALUES (?,?)', (owner, now))
            authenticated = auth_call('POST', '/token?grant_type=password', config['service_role_key'], {'email': user['email'], 'password': body['password']})
            fresh_token = authenticated.get('access_token')
            if not fresh_token or authenticated.get('user', {}).get('id') != owner:
                return jsonify(error='authentication_failed'), 403
            # Only server-validated owner; never use a target ID from the request.
            auth_call('DELETE', '/admin/users/'+owner, config['service_role_key'], {'should_soft_delete': False})
            return jsonify(deleted=True)
        except HTTPError as error:
            if error.code in (400, 401, 403, 422):
                return jsonify(error='authentication_failed'), 403
            if error.code == 429:
                return jsonify(error='rate_limited'), 429
            return jsonify(error='account_service_unavailable'), 503
        except Exception:
            return jsonify(error='account_service_unavailable'), 503
        finally:
            if fresh_token:
                try:
                    auth_call('POST', '/logout?scope=local', fresh_token)
                except Exception:
                    pass  # Deleting the user already removes sessions; do not mask success.
    return app


def load_app():
    config = json.loads(Path(os.environ.get('MEDIARY_ACCOUNT_CONFIG', '/opt/mediary-supabase/secrets/account-service.json')).read_text())
    return create_app(config)
