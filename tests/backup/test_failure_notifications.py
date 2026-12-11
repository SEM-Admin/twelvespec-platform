import importlib.util
import os
from pathlib import Path
import ssl
import unittest
from unittest.mock import patch, MagicMock

module = Path(__file__).resolve().parents[2] / 'infra/backup/notify-failure.py'
spec = importlib.util.spec_from_file_location('notifications', module)
notifications = importlib.util.module_from_spec(spec)
spec.loader.exec_module(notifications)


class FailureNotifications(unittest.TestCase):
    def env(self):
        return {'TWELVESPEC_BACKUP_APPROVED': '1', 'BACKUP_ALERT_EMAIL': 'owner@example.test', 'SMTP_USERNAME': 'operator@example.test', 'SMTP_APP_PASSWORD': 'synthetic-test-only', 'GITHUB_RUN_ID': '12345'}

    def test_blocks_unapproved_and_multiple_recipients(self):
        for change in [{'TWELVESPEC_BACKUP_APPROVED': '0'}, {'BACKUP_ALERT_EMAIL': 'owner@example.test,other@example.test'}, {'BACKUP_ALERT_EMAIL': 'owner@example.test\nBcc: other@example.test'}, {'GITHUB_RUN_ID': 'untrusted/path'}]:
            with self.assertRaises(ValueError):
                notifications.failure_message({**self.env(), **change})

    def test_no_source_errors_customer_content_or_secrets_in_notification(self):
        env = {**self.env(), 'RAW_ERROR': 'SYNTHETIC PRIVATE CUSTOMER', 'PGPASSWORD': 'synthetic-db-secret'}
        message = notifications.failure_message(env)
        text = message.as_string()
        self.assertNotIn(env['RAW_ERROR'], text)
        self.assertNotIn(env['PGPASSWORD'], text)
        self.assertIn('actions/runs/12345', text)

    def test_verified_tls_and_one_owner_delivery_without_network(self):
        smtp = MagicMock()
        with patch.dict(os.environ, self.env(), clear=True), patch.object(notifications.smtplib, 'SMTP_SSL') as client:
            client.return_value.__enter__.return_value = smtp
            notifications.main()
            self.assertEqual(client.call_args.args, ('smtp.gmail.com', 465))
            context = client.call_args.kwargs['context']
            self.assertEqual(context.verify_mode, ssl.CERT_REQUIRED)
            self.assertTrue(context.check_hostname)
            smtp.send_message.assert_called_once()
            self.assertEqual(smtp.send_message.call_args.args[0]['To'], 'owner@example.test')


if __name__ == '__main__':
    unittest.main()
