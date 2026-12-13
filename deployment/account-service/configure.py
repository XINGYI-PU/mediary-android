"""Run ONLY on the existing server; never prints secrets or rewrites .env."""
import json
import os
from pathlib import Path

root = Path('/opt/mediary-supabase')
target = root/'secrets/account-service.json'
if target.exists():
    raise SystemExit('Configuration exists. Edit it on the server; refusing to overwrite.')
settings = {'SERVICE_ROLE_KEY', 'SES_FROM_EMAIL', 'SES_SIGNUP_ID', 'SES_RECOVERY_ID', 'SES_EMAIL_CHANGE_ID'}
values = {}
for line in (root/'.env').read_text().splitlines():
    key, sep, value = line.partition('=')
    if sep and key.strip() in settings:
        values[key.strip()] = value.strip().strip('\"\'')
if not values.get('SERVICE_ROLE_KEY'):
    raise SystemExit('SERVICE_ROLE_KEY was not found; do not use the public anon key here.')
if not values.get('SES_FROM_EMAIL'):
    raise SystemExit('Set SES_FROM_EMAIL to your verified sender.')
templates = {}
for action in ('signup', 'recovery', 'email_change'):
    name = 'SES_' + action.upper() + '_ID'
    template_id = values.get(name, '')
    if not template_id.isascii() or not template_id.isdecimal() or int(template_id) < 1:
        raise SystemExit(f'Set {name} to a positive integer.')
    templates[action] = int(template_id)
config = {'auth_url': 'http://127.0.0.1:8000/auth/v1', 'service_role_key': values['SERVICE_ROLE_KEY'],
          'hook_secret_file': str(root/'secrets/send-email-hook.secret'), 'ses_credentials_file': str(root/'secrets/tencent-ses.json'),
          'from_email': values['SES_FROM_EMAIL'],
          'templates': templates,
          'allowed_redirects': ['medidiary://auth/callback'], 'web_origins': [],
          'state_db': str(root/'account-service/state/account.sqlite3')}
os.umask(0o077)
with target.open('x') as output:
    json.dump(config, output, indent=2)
print('Configuration created; no credentials printed.')
