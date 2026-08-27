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

// A 7-digit code, not a link (founder, 2026-08-27). The subject and the
// opening line both name WHICH code this is: a reader who asked for a reset
// while a signup verification is still in their inbox has two 7-digit codes
// to choose between, and the shorter-lived one is not obviously the right
// one to pick.
export async function sendPasswordResetCodeEmail(email: string, otp: string) {
  if (!resend) {
    // No RESEND_API_KEY configured yet — log instead, so the reset flow is
    // still testable end to end locally.
    console.log(`[email:password-reset-code] to=${email} code=${otp}`);
    return;
  }

  try {
    const { error } = await resend.emails.send({
      from: FROM,
      to: email,
      subject: "Your bookween password reset code",
      html: `
        <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto;">
          <h2 style="color: #0F6B57;">Reset your password</h2>
          <p>Enter this code to choose a new bookween password:</p>
          <p style="font-size: 32px; font-weight: 700; letter-spacing: 6px;">${otp}</p>
          <p style="color: #82828A; font-size: 13px;">This code expires in 5 minutes. If you didn't ask to reset your password, you can ignore this email — nothing has changed.</p>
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
    console.warn(`[email:password-reset-code] delivery unavailable: ${message}`);
    console.log(`[email:password-reset-code] to=${email} code=${otp}`);
  }
}

// Step one of an email change: sent to the address currently on the
// account, not to the new one. Whoever holds the account's existing inbox
// has to approve the move — otherwise a stolen session could quietly walk
// the account over to an address its owner cannot reach.
export async function sendEmailChangeConfirmation(
  currentEmail: string,
  newEmail: string,
  confirmUrl: string,
) {
  if (!resend) {
    console.log(`[email:change-confirm] to=${currentEmail} new=${newEmail} url=${confirmUrl}`);
    return;
  }

  try {
    const { error } = await resend.emails.send({
      from: FROM,
      to: currentEmail,
      subject: "Confirm your bookween email change",
      html: `
        <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto;">
          <h2 style="color: #0F6B57;">Confirm your email change</h2>
          <p>Someone asked to change the email on this bookween account to <strong>${newEmail}</strong>.</p>
          <p><a href="${confirmUrl}" style="display: inline-block; padding: 12px 20px; border-radius: 8px; background: #0F6B57; color: #EDEEE9; text-decoration: none;">Confirm the change</a></p>
          <p style="color: #7A8A8F; font-size: 13px;">We'll then send one more link to the new address to prove it is reachable — the change only takes effect after both.</p>
          <p style="color: #7A8A8F; font-size: 13px;">If this wasn't you, do not click the link. Your address stays as it is, and it is worth changing your password.</p>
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
    console.warn(`[email:change-confirm] delivery unavailable: ${message}`);
    console.log(`[email:change-confirm] to=${currentEmail} new=${newEmail} url=${confirmUrl}`);
  }
}

// Step two: sent to the NEW address once the current one approved the
// change. Clicking it is what actually moves the account.
export async function sendNewEmailVerification(newEmail: string, verifyUrl: string) {
  if (!resend) {
    console.log(`[email:change-verify] to=${newEmail} url=${verifyUrl}`);
    return;
  }

  try {
    const { error } = await resend.emails.send({
      from: FROM,
      to: newEmail,
      subject: "Verify your new bookween email",
      html: `
        <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto;">
          <h2 style="color: #0F6B57;">Verify your new email</h2>
          <p>Confirm this address to finish moving your bookween account to it.</p>
          <p><a href="${verifyUrl}" style="display: inline-block; padding: 12px 20px; border-radius: 8px; background: #0F6B57; color: #EDEEE9; text-decoration: none;">Verify this address</a></p>
          <p style="color: #7A8A8F; font-size: 13px;">If you didn't ask for this, you can ignore it — nothing changes until this link is used.</p>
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
    console.warn(`[email:change-verify] delivery unavailable: ${message}`);
    console.log(`[email:change-verify] to=${newEmail} url=${verifyUrl}`);
  }
}
