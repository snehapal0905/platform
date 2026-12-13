"""
Automatic emails to candidates (sent over SMTP: Brevo, Gmail, Zoho, etc.).

Settings come from data/mail.json (kept out of git), for example:

    {
      "host": "smtp-relay.brevo.com",
      "port": 587,
      "user": "your-smtp-login",
      "password": "your-smtp-key",
      "from_email": "careers@yourdomain.com",
      "from_name": "Zenithal Labs Careers",
      "site_url": "https://your-site.com"
    }

Port 465 uses SSL; any other port uses STARTTLS. Without the file, no emails are sent.
"""
import html
import json
import os
import smtplib
import ssl
import threading
from email.message import EmailMessage
from email.utils import formataddr

INTERVIEW_HOURS = 24


def load_settings(data_dir):
    path = os.path.join(data_dir, "mail.json")
    if not os.path.exists(path):
        return None
    with open(path, encoding="utf-8") as f:
        cfg = json.load(f)
    missing = [k for k in ("host", "user", "password", "from_email") if not cfg.get(k)]
    if missing:
        print(f"  Email disabled: data/mail.json is missing {', '.join(missing)}")
        return None
    cfg.setdefault("port", 587)
    cfg.setdefault("from_name", "Zenithal Labs Careers")
    cfg.setdefault("site_url", "http://localhost:5000")
    return cfg


def application_email(first_name, role, interview_link):
    """Subject, plain-text body and HTML body of the 'thank you for applying' email."""
    subject = f"Thank you for applying – {role} at Zenithal Labs"
    text = f"""Hi {first_name},

Thank you for applying for the {role} role at Zenithal Labs. We've received your application and resume.

What happens next

1. Online interview (within {INTERVIEW_HOURS} hours)
   Please take your online interview within {INTERVIEW_HOURS} hours of applying; after that the link expires.
   It takes about 10 minutes. You'll need a laptop or computer with a working camera and microphone.

   Take interview now: {interview_link}

2. Review
   Our team reviews your application and interview within 1–3 working days.

3. Decision
   We'll email you with the outcome and next steps.

Best regards,
Hiring Team
Zenithal Labs
"""
    e = html.escape
    step = lambda n, title, body: f"""
      <tr><td style="padding:0 0 18px">
        <table role="presentation" cellpadding="0" cellspacing="0"><tr>
          <td valign="top" style="width:34px;font:600 13px Arial,sans-serif;color:#9a6700">0{n}</td>
          <td style="font:15px/1.6 Arial,sans-serif;color:#2b2b2a"><b style="color:#1d1d1b">{title}</b><br>{body}</td>
        </tr></table>
      </td></tr>"""
    body_html = f"""<!DOCTYPE html>
<html><body style="margin:0;padding:0;background:#f4f2ed">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f2ed;padding:32px 12px">
<tr><td align="center">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:580px;background:#ffffff;border-top:4px solid #ffcd5c">
    <tr><td style="padding:28px 36px 8px;font:600 18px Arial,sans-serif;color:#1d1d1b">Zenithal <span style="color:#8a877f;font-weight:400">Labs</span></td></tr>
    <tr><td style="padding:16px 36px 8px;font:15px/1.6 Arial,sans-serif;color:#2b2b2a">
      <p style="margin:0 0 14px">Hi {e(first_name)},</p>
      <p style="margin:0 0 24px">Thank you for applying for the <b style="color:#1d1d1b">{e(role)}</b> role at Zenithal Labs. We've received your application and resume.</p>
      <p style="margin:0 0 16px;font:600 12px Arial,sans-serif;letter-spacing:1.5px;text-transform:uppercase;color:#75726b">What happens next</p>
    </td></tr>
    <tr><td style="padding:0 36px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">
      {step(1, f"Online interview (within {INTERVIEW_HOURS} hours)",
            f"Please take your online interview within {INTERVIEW_HOURS} hours of applying; after that the link expires. "
            "It takes about 10 minutes. You'll need a laptop or computer with a working camera and microphone.")}
      <tr><td style="padding:0 0 26px 34px">
        <a href="{e(interview_link)}" style="display:inline-block;background:#2b2b2a;color:#ffffff;text-decoration:none;font:600 13px Arial,sans-serif;letter-spacing:1px;text-transform:uppercase;padding:14px 26px">Take interview now</a>
      </td></tr>
      {step(2, "Review", "Our team reviews your application and interview within 1–3 working days.")}
      {step(3, "Decision", "We'll email you with the outcome and next steps.")}
    </table></td></tr>
    <tr><td style="padding:8px 36px 32px;font:15px/1.6 Arial,sans-serif;color:#2b2b2a">Best regards,<br>Hiring Team<br>Zenithal Labs</td></tr>
  </table>
</td></tr>
</table>
</body></html>"""
    return subject, text, body_html


def _send(cfg, to_email, subject, text, body_html):
    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = formataddr((cfg["from_name"], cfg["from_email"]))
    msg["To"] = to_email
    msg.set_content(text)
    msg.add_alternative(body_html, subtype="html")
    port = int(cfg["port"])
    ctx = ssl.create_default_context()
    if port == 465:
        with smtplib.SMTP_SSL(cfg["host"], port, context=ctx, timeout=20) as s:
            s.login(cfg["user"], cfg["password"])
            s.send_message(msg)
    else:
        with smtplib.SMTP(cfg["host"], port, timeout=20) as s:
            s.starttls(context=ctx)
            s.login(cfg["user"], cfg["password"])
            s.send_message(msg)


def send_application_email(cfg, to_email, full_name, role, interview_path):
    """Send in the background so the candidate isn't kept waiting. Failures are logged, never raised."""
    if not cfg:
        return
    first = (full_name or "there").split()[0]
    link = cfg["site_url"].rstrip("/") + interview_path
    subject, text, body_html = application_email(first, role, link)

    def run():
        try:
            _send(cfg, to_email, subject, text, body_html)
        except Exception as exc:  # noqa: BLE001 - email must never break an application
            print(f"  Could not send application email: {type(exc).__name__}: {exc}")

    threading.Thread(target=run, daemon=True).start()
