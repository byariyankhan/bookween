import { Resend } from "resend";

const FROM = process.env.EMAIL_FROM ?? "bookween <onboarding@resend.dev>";

const resend = process.env.RESEND_API_KEY
  ? new Resend(process.env.RESEND_API_KEY)
  : null;

export async function sendVerificationCodeEmail(email: string, otp: string) {
  if (!resend) {
    // No RESEND_API_KEY configured yet — log instead of sending so the
    // verification flow is still testable end-to-end locally.
    console.log(`[email:verification-code] to=${email} code=${otp}`);
    return;
  }

  try {
    const { error } = await resend.emails.send({
      from: FROM,
      to: email,
      subject: "Verify your bookween email",
      html: `
        <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto;">
          <h2 style="color: #0F6B57;">Verify your email</h2>
          <p>Enter this code to verify your bookween account:</p>
          <p style="font-size: 32px; font-weight: 700; letter-spacing: 6px;">${otp}</p>
          <p style="color: #7A8A8F; font-size: 13px;">This code expires in 5 minutes. If you didn't request this, you can ignore this email.</p>
        </div>
      `,
    });

    if (error) {
      throw new Error(error.message);
    }
  } catch (error) {
    if (process.env.NODE_ENV === "production") {
      throw error;
    }

    const message = error instanceof Error ? error.message : "Unknown delivery error";
    console.warn(`[email:verification-code] delivery unavailable: ${message}`);
    console.log(`[email:verification-code] to=${email} code=${otp}`);
  }
}

export async function sendPasswordResetEmail(email: string, resetUrl: string) {
  if (!resend) {
    console.log(`[email:password-reset] to=${email} url=${resetUrl}`);
    return;
  }

  try {
    const { error } = await resend.emails.send({
      from: FROM,
      to: email,
      subject: "Reset your bookween password",
      html: `
        <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto;">
          <h2 style="color: #0F6B57;">Reset your password</h2>
          <p>Use the link below to choose a new bookween password.</p>
          <p><a href="${resetUrl}" style="display: inline-block; padding: 12px 20px; border-radius: 8px; background: #0F6B57; color: #EDEEE9; text-decoration: none;">Reset password</a></p>
          <p style="color: #7A8A8F; font-size: 13px;">This link expires in one hour. If you didn't request it, you can ignore this email.</p>
        </div>
      `,
    });

    if (error) {
      throw new Error(error.message);
    }
  } catch (error) {
    if (process.env.NODE_ENV === "production") {
      throw error;
    }

    const message = error instanceof Error ? error.message : "Unknown delivery error";
    console.warn(`[email:password-reset] delivery unavailable: ${message}`);
    console.log(`[email:password-reset] to=${email} url=${resetUrl}`);
  }
}
