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
// 11.04 — the code that proves the NEW address is reachable. One step:
// the account's password was already checked before this was sent, and a
// code typed into the screen that asked for it never travels through a URL
// (the same reason password reset stopped using links).
export async function sendEmailChangeCodeEmail(newEmail: string, otp: string) {
  if (!resend) {
    console.log(`[email:change-code] to=${newEmail} code=${otp}`);
    return;
  }

  try {
    const { error } = await resend.emails.send({
      from: FROM,
      to: newEmail,
      subject: `${otp} is your bookween email change code`,
      html: `
        <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto;">
          <h2 style="color: #0F6B57;">Confirm your new email</h2>
          <p>Someone asked to move a bookween account to this address. Enter this code to finish:</p>
          <p style="font-size: 30px; font-weight: 700; letter-spacing: 6px; color: #0F6B57;">${otp}</p>
          <p style="color: #7A8A8F; font-size: 13px;">The code expires in 15 minutes.</p>
          <p style="color: #7A8A8F; font-size: 13px;">If you weren't expecting this, ignore it — nothing changes without the code.</p>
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
    console.warn(`[email:change-code] delivery unavailable: ${message}`);
    console.log(`[email:change-code] to=${newEmail} code=${otp}`);
  }
}

// Sent to the address the account just LEFT. It asks for nothing and can
// be ignored — its only job is to make sure the owner finds out.
//
// The change itself needs the password and a code in the new inbox, so a
// stolen session alone cannot do it. What this covers is the case where
// the password is known too: without it, an account can be moved away and
// the person it belonged to never hears a thing.
export async function sendEmailChangedNotice(oldEmail: string, newEmail: string) {
  if (!resend) {
    console.log(`[email:changed-notice] to=${oldEmail} new=${newEmail}`);
    return;
  }

  try {
    await resend.emails.send({
      from: FROM,
      to: oldEmail,
      subject: "Your bookween email address was changed",
      html: `
        <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto;">
          <h2 style="color: #0F6B57;">Your email address was changed</h2>
          <p>The bookween account that used this address now uses <strong>${newEmail}</strong>.</p>
          <p style="color: #7A8A8F; font-size: 13px;">You don't need to do anything. If this wasn't you, someone knows your password — reset it from the new address, or contact support.</p>
        </div>
      `,
    });
  } catch (error) {
    // A notice that fails to send must never fail the change itself: the
    // address has already moved by the time this runs, and throwing here
    // would report an error for something that already succeeded.
    const message = error instanceof Error ? error.message : "Unknown delivery error";
    console.warn(`[email:changed-notice] delivery unavailable: ${message}`);
  }
}
