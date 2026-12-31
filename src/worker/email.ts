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

export type SignupEmailKind = "CONFIRMED" | "CANCELLED" | "REMINDER" | "UNSIGNED_REMINDER";

export async function sendSignupEmail(
  env: Env,
  params: {
    kind: SignupEmailKind;
    to: string;
    familyName: string;
    eventTitle: string;
    category: string;
    classroomName: string;
    eventDate?: string | null;
    description?: string | null;
    slotLabel?: string | null;
    notes?: string | null;
  }
): Promise<EmailSendResult> {
  if (!env.RESEND_API_KEY) {
    return {
      sent: false,
      reason: "RESEND_API_KEY is not configured yet.",
    };
  }

  const from = env.EMAIL_FROM || "Forbes Academy Montessori <portal@mail.forbes.academy>";
  const safeFamily = escapeHtml(params.familyName);
  const safeTitle = escapeHtml(params.eventTitle);
  const safeRoom = escapeHtml(params.classroomName);
  const safeDate = params.eventDate ? escapeHtml(params.eventDate) : null;
  const safeSlot = params.slotLabel ? escapeHtml(params.slotLabel) : null;
  const safeDesc = params.description ? escapeHtml(params.description) : null;
  const safeNotes = params.notes ? escapeHtml(params.notes) : null;

  let subject = `Signup confirmed: ${params.eventTitle}`;
  let heading = "You're signed up!";
  let intro = `Thank you for signing up for <strong>${safeTitle}</strong>. Your spot is confirmed:`;
  let accentBadge = "Confirmed";

  if (params.kind === "CANCELLED") {
    subject = `Signup released: ${params.eventTitle}`;
    heading = "Your signup spot was released";
    intro = `Your reserved spot for <strong>${safeTitle}</strong> has been released and is now available to other families.`;
    accentBadge = "Cancelled";
  } else if (params.kind === "REMINDER") {
    subject = `Reminder: ${params.eventTitle}`;
    heading = "Friendly Event Reminder";
    intro = `This is a friendly reminder about your upcoming signup for <strong>${safeTitle}</strong>:`;
    accentBadge = "Reminder";
  } else if (params.kind === "UNSIGNED_REMINDER") {
    subject = `Please sign up: ${params.eventTitle}`;
    heading = "Spots Still Available";
    intro = `We'd love to have your family join <strong>${safeTitle}</strong>. Please visit the Forbes Academy Parent Portal to choose a time slot that works best for you.`;
    accentBadge = "Action Needed";
  }

  const detailsRows = [
    safeSlot ? `<p style="margin:0 0 6px;font-size:14px;"><strong>Time / Item:</strong> ${safeSlot}</p>` : "",
    safeDate ? `<p style="margin:0 0 6px;font-size:14px;"><strong>Date:</strong> ${safeDate}</p>` : "",
    `<p style="margin:0 0 6px;font-size:14px;"><strong>Group:</strong> ${safeRoom}</p>`,
    safeNotes ? `<p style="margin:0 0 6px;font-size:14px;"><strong>Note:</strong> ${safeNotes}</p>` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const html = `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:0;background-color:#F8F4FC;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#26133B;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:540px;background-color:#FFFFFF;border:1px solid #E3D7F0;border-top:5px solid #EDD015;border-radius:16px;overflow:hidden;">
            <tr>
              <td style="background-color:#5D1694;padding:22px 28px;color:#FFFFFF;">
                <p style="margin:0;font-size:19px;font-weight:700;">Forbes Academy Montessori</p>
                <p style="margin:4px 0 0;font-size:11px;color:#FDF7CC;letter-spacing:0.06em;text-transform:uppercase;">${accentBadge}</p>
              </td>
            </tr>
            <tr>
              <td style="padding:26px 28px;">
                <p style="margin:0 0 10px;font-size:17px;font-weight:600;color:#26133B;">${heading}</p>
                <p style="margin:0 0 14px;font-size:14px;line-height:1.55;color:#3D2659;">Hi ${safeFamily},</p>
                <p style="margin:0 0 16px;font-size:14px;line-height:1.55;color:#3D2659;">${intro}</p>
                <div style="background-color:#F8F4FC;border:1px solid #E3D7F0;border-radius:12px;padding:14px 16px;margin:0 0 18px;color:#26133B;">
                  ${detailsRows}
                  ${safeDesc ? `<p style="margin:8px 0 0;font-size:12px;color:#664F82;">${safeDesc}</p>` : ""}
                </div>
                <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 18px;">
                  <tr>
                    <td style="background-color:#5D1694;border-radius:10px;">
                      <a href="https://portal.forbes.academy" style="display:inline-block;padding:11px 22px;color:#FFFFFF;text-decoration:none;font-size:13px;font-weight:600;">
                        Open Parent Portal
                      </a>
                    </td>
                  </tr>
                </table>
                <p style="margin:0;font-size:11px;color:#7A6891;border-top:1px solid #E3D7F0;padding-top:12px;">
                  Questions or need to reschedule? Simply reply to this email.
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
    `Forbes Academy Montessori — ${heading}`,
    ``,
    `Hi ${params.familyName},`,
    params.kind === "CANCELLED"
      ? `Your reserved spot for ${params.eventTitle} has been released.`
      : params.kind === "UNSIGNED_REMINDER"
      ? `Spots are still available for ${params.eventTitle}. Visit https://portal.forbes.academy to pick a time slot.`
      : params.kind === "REMINDER"
      ? `Friendly reminder about your upcoming signup for ${params.eventTitle}:`
      : `Your signup for ${params.eventTitle} is confirmed!`,
    params.slotLabel ? `Time / Item: ${params.slotLabel}` : "",
    params.eventDate ? `Date: ${params.eventDate}` : "",
    `Group: ${params.classroomName}`,
    params.notes ? `Note: ${params.notes}` : "",
    ``,
    `Manage in the Parent Portal: https://portal.forbes.academy`,
    `Need to change something? Simply reply to this email.`,
  ]
    .filter(Boolean)
    .join("\n");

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
        subject,
        html,
        text,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      return { sent: false, reason: `Email returned ${response.status}: ${errorText.slice(0, 140)}` };
    }
    return { sent: true };
  } catch (err) {
    return {
      sent: false,
      reason: err instanceof Error ? err.message : "Failed to reach email service.",
    };
  }
}
