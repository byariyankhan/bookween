// The one statement of how long a code is and how long you wait to resend.
//
// Seven digits, not six (founder, 2026-08-27). The old length was written
// out five separate times inside email-otp-form.tsx — as `6`, as `6 - index`
// and as the `5` that is "the last box" — so changing it meant finding every
// one of them and getting the arithmetic right each time. It is one constant
// now, and the last index is derived rather than typed.
export const OTP_LENGTH = 7;

// The Figma frames show "Resend available in 00:59", so the button unlocks a
// minute after a code is sent. Enforced in the UI only: the server's own
// rate limiting is what actually protects the endpoint, and a countdown a
// reader can skip with a page reload is a courtesy, not a control.
export const OTP_RESEND_SECONDS = 60;

// The plugin discards the stored code after this many wrong attempts
// (allowedAttempts in server/auth.ts). The UI says so before it happens,
// rather than after the code has already been thrown away.
export const OTP_MAX_ATTEMPTS = 3;

// Digits only, never longer than a code. Used by both the per-box typing
// path and the paste path so a pasted code and a typed one cannot disagree
// about what counts as valid input.
export function normalizeOtp(value: string): string {
  return value.replace(/\D/g, "").slice(0, OTP_LENGTH);
}

// "00:59" — a countdown reads wrong without the leading zeros.
export function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

// What a single OTP box should actually receive from an onChange.
//
// The boxes deliberately carry no maxLength, so that a browser autofilling
// the whole code into the first box writes all of it rather than one digit.
// The cost is that typing into a box that ALREADY has a digit hands back
// both: "5" plus a typed "8" arrives as "58", or as "85" when the caret sat
// at the start of the box. Writing that through unchanged sets two boxes
// from one keystroke.
//
// So: if the box had a digit and more than one came back, drop the old one
// and treat the rest as what was typed. With nothing there before, or a
// genuine multi-digit autofill, the input passes through whole.
export function applyBoxInput(previous: string, rawValue: string): string {
  const raw = normalizeOtp(rawValue);
  if (!previous || raw.length <= 1) return raw;
  return raw.startsWith(previous) ? raw.slice(previous.length) : raw.replace(previous, "");
}
