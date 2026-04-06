import nodemailer from "nodemailer";

function createTransporter() {
  const host = process.env.SMTP_HOST;
  const port = parseInt(process.env.SMTP_PORT || "587", 10);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASSWORD;

  if (!host || !user || !pass) {
    console.error("[EMAIL] SMTP credentials not configured");
    return null;
  }

  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });
}

export async function sendRecoveryEmail(to: string, recoveryUrl: string): Promise<boolean> {
  const transporter = createTransporter();
  if (!transporter) return false;

  const from = process.env.SMTP_FROM || process.env.SMTP_USER;

  try {
    await transporter.sendMail({
      from,
      to,
      subject: "Sign in to The Upper Room",
      html: `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Sign in to The Upper Room</title>
</head>
<body style="margin:0;padding:0;background-color:#0a0f1e;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#0a0f1e;padding:40px 20px;">
    <tr>
      <td align="center">
        <table width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;">
          <tr>
            <td style="padding:32px;background:#111827;border-radius:16px;border:1px solid rgba(212,175,55,0.15);">
              <h1 style="margin:0 0 8px;color:#d4af37;font-size:22px;font-weight:700;text-align:center;">The Upper Room</h1>
              <p style="margin:0 0 24px;color:rgba(255,255,255,0.5);font-size:14px;text-align:center;font-style:italic;">Be still. Enter.</p>
              
              <p style="margin:0 0 16px;color:rgba(255,255,255,0.85);font-size:16px;line-height:1.6;">
                You requested a sign-in link for your account. Click the button below to sign in and set a new password.
              </p>
              
              <div style="text-align:center;margin:28px 0;">
                <a href="${recoveryUrl}" style="display:inline-block;background:#d4af37;color:#0a0f1e;text-decoration:none;font-weight:700;font-size:16px;padding:14px 32px;border-radius:12px;">
                  Sign In &amp; Set Password
                </a>
              </div>
              
              <p style="margin:0 0 8px;color:rgba(255,255,255,0.45);font-size:13px;line-height:1.6;">
                This link expires in 1 hour and can only be used once. If you didn't request this, you can safely ignore this email.
              </p>
              
              <hr style="border:none;border-top:1px solid rgba(255,255,255,0.08);margin:24px 0;">
              
              <p style="margin:0;color:rgba(255,255,255,0.3);font-size:12px;text-align:center;">
                The Upper Room &mdash; upperroomlearning.com
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
      `.trim(),
      text: `Sign in to The Upper Room\n\nClick this link to sign in and set a new password:\n${recoveryUrl}\n\nThis link expires in 1 hour and can only be used once.\n\nIf you didn't request this, you can safely ignore this email.`,
    });
    console.log(`[EMAIL] Recovery email sent to ${to}`);
    return true;
  } catch (err) {
    console.error("[EMAIL] Failed to send recovery email:", err);
    return false;
  }
}
