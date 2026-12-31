/**
 * Branded Transactional Email Helper (Resend)
 *
 * Powers one-time invite emails for Guides, Admins, and Parents.
 * Gracefully degrades with a copyable invite link when RESEND_API_KEY is not set yet.
 */

export interface EmailSendResult {
  sent: boolean;
  reason?: string;
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function roleLabel(role: string): string {
  if (role === "ADMIN") return "Administrator";
  if (role === "GUIDE") return "Lead / Assistant Guide";
  return "Parent / Guardian";
}

export async function sendInviteEmail(
  env: Env,
  params: { to: string; fullName: string; role: string; inviteUrl: string }
): Promise<EmailSendResult> {
  if (!env.RESEND_API_KEY) {
    return {
      sent: false,
      reason:
        "RESEND_API_KEY is not configured yet. Share the copyable invite link below or add RESEND_API_KEY in Cloudflare Workers Secrets.",
    };
  }

  const from = env.EMAIL_FROM || "Forbes Academy Montessori <portal@mail.forbes.academy>";
  const safeName = escapeHtml(params.fullName);
  const safeRole = escapeHtml(roleLabel(params.role));
  const safeUrl = escapeHtml(params.inviteUrl);

  const html = `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:0;background-color:#F8F4FC;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#26133B;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:540px;background-color:#FFFFFF;border:1px solid #E3D7F0;border-top:5px solid #EDD015;border-radius:16px;overflow:hidden;">
            <tr>
              <td style="background-color:#5D1694;padding:24px 28px;color:#FFFFFF;">
                <p style="margin:0;font-size:20px;font-weight:700;letter-spacing:-0.01em;">Forbes Academy Montessori</p>
                <p style="margin:6px 0 0;font-size:12px;color:#FDF7CC;font-style:italic;">&ldquo;Put heart, soul, and passion into everything you do&rdquo;</p>
              </td>
            </tr>
            <tr>
              <td style="padding:28px;">
                <p style="margin:0 0 12px;font-size:16px;font-weight:600;color:#26133B;">Welcome, ${safeName}!</p>
                <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#3D2659;">
                  You have been invited to join the private <strong>Forbes Academy Montessori Portal</strong> as a <strong>${safeRole}</strong>.
                </p>
                <p style="margin:0 0 24px;font-size:14px;line-height:1.6;color:#3D2659;">
                  Click the button below to create your password and sign in securely:
                </p>
                <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 24px;">
                  <tr>
                    <td style="background-color:#5D1694;border-radius:10px;">
                      <a href="${safeUrl}" style="display:inline-block;padding:12px 24px;color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:600;">
                        Set Your Password &amp; Sign In
                      </a>
                    </td>
                  </tr>
                </table>
                <p style="margin:0 0 8px;font-size:12px;color:#664F82;line-height:1.5;">
                  This single-use link expires in <strong>48 hours</strong>. If the button does not work, copy and paste this link into your browser:
                </p>
                <p style="margin:0 0 18px;font-size:11px;word-break:break-all;color:#5D1694;">${safeUrl}</p>
                <p style="margin:0;font-size:11px;color:#7A6891;border-top:1px solid #E3D7F0;padding-top:14px;">
                  If you weren&rsquo;t expecting this invitation, you can safely ignore this email.
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const text = [
    `Welcome to Forbes Academy Montessori, ${params.fullName}!`,
    ``,
    `You have been invited to join the private Forbes Academy Montessori Portal as a ${roleLabel(params.role)}.`,
    ``,
    `Set your password and sign in using this single-use link (expires in 48 hours):`,
    params.inviteUrl,
    ``,
    `"Put heart, soul, and passion into everything you do"`,
  ].join("\n");

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [params.to],
        reply_to: "erik@forbes.academy",
        subject: "You're invited to the Forbes Academy Montessori Portal",
        html,
        text,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      return {
        sent: false,
        reason: `Email delivery returned ${response.status}: ${errorText.slice(0, 180)}`,
      };
    }

    return { sent: true };
  } catch (err) {
    return {
      sent: false,
      reason: err instanceof Error ? err.message : "Failed to reach email service.",
    };
  }
}
