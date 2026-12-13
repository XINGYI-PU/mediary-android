import json
import base64
from datetime import datetime, timezone, timedelta
import tempfile
import unittest
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import parse_qs
from unittest.mock import Mock
from app import create_app, mail_jobs

OWNER = 'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa'
OTHER = 'bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb'


class AccountTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.config = {'state_db': str(Path(self.temp.name)/'state.db'), 'templates': {'signup': 1, 'recovery': 2, 'email_change': 3},
                       'allowed_redirects': ['medidiary://auth/callback'], 'web_origins': ['http://localhost:8082'], 'service_role_key': 'server-secret'}
        self.calls = []
        self.password_ok = True
        self.returned_owner = OWNER
        def auth(method, path, token, body=None):
            self.calls.append((method, path, token, body))
            if path == '/user':
                if token != 'valid-user-token':
                    raise HTTPError('', 401, '', {}, None)
                return {'id': OWNER, 'email': 'old@example.test'}
            if path.startswith('/token'):
                if not self.password_ok:
                    raise HTTPError('', 400, '', {}, None)
                return {'access_token': 'fresh-token', 'user': {'id': self.returned_owner}}
            return {}
        self.mail = Mock()
        self.verify = Mock(side_effect=lambda raw, headers: json.loads(raw))
        self.app = create_app(self.config, auth, self.mail, self.verify)
        self.client = self.app.test_client()

    def payload(self, action='signup'):
        return {'user': {'email': 'old@example.test', 'new_email': 'new@example.test'}, 'email_data': {
            'email_action_type': action, 'redirect_to': 'medidiary://auth/callback', 'token_hash': 'hash-to-new', 'token_hash_new': 'hash-to-old'}}

    def delete(self, **extra):
        return self.client.post('/account/delete', json={'password': 'test-password', **extra}, headers={'Authorization': 'Bearer valid-user-token'})

    def test_delete_uses_verified_owner_not_payload(self):
        response = self.delete(user_id=OTHER)
        self.assertEqual(response.json, {'deleted': True})
        self.assertIn(('DELETE', '/admin/users/'+OWNER, 'server-secret', {'should_soft_delete': False}), self.calls)
        self.assertEqual(self.calls[-1][1], '/logout?scope=local')

    def test_wrong_password_never_deletes(self):
        self.password_ok = False
        self.assertEqual(self.delete().status_code, 403)
        self.assertFalse(any(c[0] == 'DELETE' for c in self.calls))

    def test_mismatched_identity_never_deletes(self):
        self.returned_owner = OTHER
        self.assertEqual(self.delete().status_code, 403)
        self.assertFalse(any(c[0] == 'DELETE' for c in self.calls))

    def test_missing_expired_token_and_bad_origin(self):
        self.assertEqual(self.client.post('/account/delete', json={'password': 'x'}).status_code, 401)
        self.assertEqual(self.client.post('/account/delete', json={'password': 'x'}, headers={'Authorization': 'Bearer expired'}).status_code, 403)
        self.assertEqual(self.client.post('/account/delete', json={'password': 'x'}, headers={'Origin': 'https://evil.test'}).status_code, 403)
        self.assertFalse(any(c[0] == 'DELETE' for c in self.calls))

    def test_rate_limit_survives_requests(self):
        self.password_ok = False
        for _ in range(5):
            self.assertEqual(self.delete().status_code, 403)
        self.assertEqual(self.delete().status_code, 429)

    def test_email_change_hash_mapping(self):
        jobs = mail_jobs(self.payload('email_change'), self.config['templates'], self.config['allowed_redirects'])
        self.assertEqual([(j[0], parse_qs(j[2])['token'][0]) for j in jobs], [('old@example.test', 'hash-to-old'), ('new@example.test', 'hash-to-new')])
        self.assertTrue(all(parse_qs(j[2])['type'] == ['email_change'] for j in jobs))

    def test_recovery_and_signup_types(self):
        for action, template in [('signup', 1), ('recovery', 2)]:
            jobs = mail_jobs(self.payload(action), self.config['templates'], self.config['allowed_redirects'])
            self.assertEqual(jobs[0][1], template)
            self.assertEqual(parse_qs(jobs[0][2])['type'], [action])

    def test_redirect_allowlist(self):
        for redirect in ['https://evil.test', 'medidiary://auth/callback?next=https://evil.test', 'medidiary://auth/callback#fragment', 'medidiary://auth/callback?sb_flow_id=bad']:
            payload = self.payload()
            payload['email_data']['redirect_to'] = redirect
            with self.assertRaises(ValueError):
                mail_jobs(payload, self.config['templates'], self.config['allowed_redirects'])
        payload['email_data']['redirect_to'] = 'medidiary://auth/callback?sb_flow_id='+'a'*32
        self.assertEqual(len(mail_jobs(payload, self.config['templates'], self.config['allowed_redirects'])), 1)

    def test_signature_rejected_before_mail(self):
        self.verify.side_effect = ValueError()
        self.assertEqual(self.client.post('/hooks/send-email', json=self.payload()).status_code, 401)
        self.mail.assert_not_called()

    def test_real_webhook_signature_and_timestamp(self):
        from standardwebhooks import Webhook
        secret = 'whsec_'+base64.b64encode(b'test-secret-for-signing-only-12345').decode()
        secret_file = Path(self.temp.name)/'hook.secret'
        secret_file.write_text('v1,'+secret)
        config = {**self.config, 'hook_secret_file': str(secret_file)}
        client = create_app(config, auth_call=Mock(), send_mail=self.mail).test_client()
        body = json.dumps(self.payload())
        for age, status in [(0, 200), (600, 401)]:
            timestamp = datetime.now(timezone.utc)-timedelta(seconds=age)
            headers = {'webhook-id': 'test-event', 'webhook-timestamp': str(int(timestamp.timestamp())), 'webhook-signature': Webhook(secret).sign('test-event', timestamp, body)}
            self.assertEqual(client.post('/hooks/send-email', data=body, headers=headers).status_code, status)
        self.assertEqual(self.mail.call_count, 1)

    def test_dual_email_partial_retry_does_not_resend_first(self):
        self.mail.side_effect = [None, RuntimeError('delivery failed'), None]
        self.assertEqual(self.client.post('/hooks/send-email', json=self.payload('email_change')).status_code, 503)
        self.assertEqual(self.client.post('/hooks/send-email', json=self.payload('email_change')).status_code, 200)
        self.assertEqual([call.args[0] for call in self.mail.call_args_list], ['old@example.test', 'new@example.test', 'new@example.test'])
        self.assertEqual(self.client.post('/hooks/send-email', json=self.payload('email_change')).status_code, 200)
        self.assertEqual(self.mail.call_count, 3)

    def test_fail_closed_without_both_email_hashes(self):
        payload = self.payload('email_change')
        del payload['email_data']['token_hash_new']
        self.assertEqual(self.client.post('/hooks/send-email', json=payload).status_code, 400)
        self.mail.assert_not_called()


if __name__ == '__main__':
    unittest.main()
