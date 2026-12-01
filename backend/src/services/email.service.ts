import nodemailer from "nodemailer";
interface InvitationEmailInput {
  fullName: string;
  email: string;
role: "SUBCONTRACTOR" | "SUPERVISOR" | "WORKER";
  invitationLink: string;
  expiresAt: Date;
}

interface EmailResult {
  sent: boolean;
  reason?: string;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };

    return entities[character];
  });
}

export async function sendInvitationEmail(
  input: InvitationEmailInput,
): Promise<EmailResult> {
  const {
    SMTP_HOST,
    SMTP_PORT,
    SMTP_USER,
    SMTP_PASS,
    EMAIL_FROM,
  } = process.env;

const roleLabel =
  input.role === "WORKER"
    ? "worker"
    : input.role === "SUPERVISOR"
      ? "supervisor"
      : "subcontractor";

  if (
    !SMTP_HOST ||
    !SMTP_PORT ||
    !SMTP_USER ||
    !SMTP_PASS ||
    !EMAIL_FROM
  ) {
    console.warn("Invitation email skipped: SMTP configuration is incomplete.");
    return {
      sent: false,
      reason: "Email service is not configured.",
    };
  }

  try {
    const port = Number(SMTP_PORT);

    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      return {
        sent: false,
        reason: "Invalid SMTP port configuration.",
      };
    }

    const transporter = nodemailer.createTransport({
      host: SMTP_HOST,
      port,
      secure: port === 465,
      auth: {
        user: SMTP_USER,
        pass: SMTP_PASS,
      },
    });

    const safeName = escapeHtml(input.fullName);
    const safeLink = escapeHtml(input.invitationLink);
    const expiry = input.expiresAt.toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Asia/Kolkata",
    });

    await transporter.sendMail({
      from: EMAIL_FROM,
      to: input.email,
     subject: `You're invited to join ProofSite AI as a ${roleLabel}`,
      text: [
        `Hello ${input.fullName},`,
        "",
       `You have been invited to join a project team on ProofSite AI as a ${roleLabel}.`,
        "",
        `Accept your invitation: ${input.invitationLink}`,
        "",
        `This invitation expires on ${expiry} (IST).`,
        "",
        "If you were not expecting this invitation, you can ignore this email.",
        "",
        "ProofSite AI",
      ].join("\n"),
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 560px; margin: auto; padding: 24px; color: #25233a;">
          <h2>You're invited to ProofSite AI</h2>
          <p>Hello ${safeName},</p>
         <p>You have been invited to join a project team as a ${roleLabel}.</p>
          <p style="margin: 28px 0;">
            <a href="${safeLink}" style="background: #6046d8; color: white; padding: 12px 20px; border-radius: 8px; text-decoration: none;">
              Accept invitation
            </a>
          </p>
          <p>This invitation expires on <strong>${expiry} (IST)</strong>.</p>
          <p>If you were not expecting this invitation, you can ignore this email.</p>
          <p>ProofSite AI</p>
        </div>
      `,
    });

    return { sent: true };
  } catch (error) {
    console.error(
      "Invitation email delivery failed:",
      error instanceof Error ? error.message : "Unknown email error",
    );

    return {
      sent: false,
      reason: "Email could not be delivered. You can share the invitation link manually.",
    };
  }
}
