"""Run configuration checks with temporary fixtures only."""
import json
from pathlib import Path
import runpy
import tempfile
import unittest
from unittest.mock import patch


class ConfigurationTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        (self.root / "secrets").mkdir()
        self.target = self.root / "secrets" / "account-service.json"

    def configure(self, change="33"):
        source = self.root / ".env"
        source.write_text(
            'SERVICE_ROLE_KEY=fixture-only\n'
            'SES_FROM_EMAIL="Mediary <test@example.com>"\n'
            'SES_SIGNUP_ID=11\nSES_RECOVERY_ID=22\n'
            f'SES_EMAIL_CHANGE_ID={change}\n'
        )
        script = Path(__file__).with_name("configure.py")
        with patch("pathlib.Path", return_value=self.root), patch("os.umask"):
            runpy.run_path(str(script))

    def test_templates_and_sender(self):
        self.configure()
        config = json.loads(self.target.read_text())
        self.assertEqual(config["templates"], {"signup": 11, "recovery": 22, "email_change": 33})
        self.assertEqual(config["from_email"], "Mediary <test@example.com>")

    def test_invalid_template_does_not_write_config(self):
        for invalid in ("", "0", "-1", "bad"):
            with self.assertRaisesRegex(SystemExit, "SES_EMAIL_CHANGE_ID"):
                self.configure(invalid)
            self.assertFalse(self.target.exists())

    def test_existing_config_is_preserved(self):
        self.target.write_text("original")
        with self.assertRaisesRegex(SystemExit, "refusing to overwrite"):
            self.configure()
        self.assertEqual(self.target.read_text(), "original")
