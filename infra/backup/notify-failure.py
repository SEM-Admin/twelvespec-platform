"""Prepared owner-only operational email. Never invoked before activation approval."""
import os
import smtplib
import ssl
import re
from email.message import EmailMessage


def failure_message(env):
    if env.get('TWELVESPEC_BACKUP_APPROVED') != '1':
        raise ValueError('BACKUP_ACTIVATION_APPROVAL_REQUIRED')
    if not re.fullmatch(r'[^@\s,<>]+@[^@\s,<>]+\.[^@\s,<>]+', env.get('BACKUP_ALERT_EMAIL', '')):
        raise ValueError('OWNER_ONLY_NOTIFICATION_REQUIRED')
    message = EmailMessage()
    message['From'] = env['SMTP_USERNAME']
    message['To'] = env['BACKUP_ALERT_EMAIL']
    message['Subject'] = 'TwelveSpec backup or recovery verification needs attention'
    # No database exceptions, passwords, snapshots, customer names or artwork.
    run_id = env.get('GITHUB_RUN_ID', '')
    if not run_id.isdigit():
        raise ValueError('VERIFIED_WORKFLOW_RUN_REQUIRED')
    message.set_content('The scheduled backup/recovery workflow failed. Real customer activation must remain closed until resolved. Review: https://github.com/SEM-Admin/twelvespec-platform/actions/runs/' + run_id)
    return message


def main():
    message = failure_message(os.environ)
    # Existing Workspace SMTP only; no new mail provider, DNS or customer sends.
    with smtplib.SMTP_SSL('smtp.gmail.com', 465, context=ssl.create_default_context(), timeout=30) as smtp:
        smtp.login(os.environ['SMTP_USERNAME'], os.environ['SMTP_APP_PASSWORD'])
        smtp.send_message(message)


if __name__ == '__main__':
    try:
        main()
    except Exception:
        raise SystemExit('OWNER_BACKUP_NOTIFICATION_FAILED')
