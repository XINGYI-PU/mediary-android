"""Run ONLY on the existing server; never prints secrets or rewrites .env."""
import json
import os
from pathlib import Path

root = Path('/opt/mediary-supabase')
target = root/'secrets/account-service.json'
if target.exists():
    raise SystemExit('Configuration exists. Edit it on the server; refusing to overwrite.')
values = {}
for line in (root/'.env').read_text().splitlines():
    key, sep, value = line.partition('=')
    if sep and key.strip() == 'SERVICE_ROLE_KEY':
        values[key.strip()] = value.strip().strip('\"\'')
if not values.get('SERVICE_ROLE_KEY'):
    raise SystemExit('SERVICE_ROLE_KEY was not found; do not use the public anon key here.')
# Confirmed approved in the user's Tencent SES Hong Kong console screenshot.
recovery = 228165
change = 228166
config = {'auth_url': 'http://127.0.0.1:8000/auth/v1', 'service_role_key': values['SERVICE_ROLE_KEY'],
          'hook_secret_file': str(root/'secrets/send-email-hook.secret'), 'ses_credentials_file': str(root/'secrets/tencent-ses.json'),
          'from_email': 'Midiary <noreply@mail.xingyipu.online>',
          'templates': {'signup': 226040, 'recovery': recovery, 'email_change': change},
          'allowed_redirects': ['medidiary://auth/callback'], 'web_origins': [],
          'state_db': str(root/'account-service/state/account.sqlite3')}
os.umask(0o077)
with target.open('x') as output:
    json.dump(config, output, indent=2)
print('Configuration created; no credentials printed.')
