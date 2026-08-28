"use client";

import { useRef, type ClipboardEvent, type KeyboardEvent } from "react";
import { applyBoxInput, normalizeOtp, OTP_LENGTH } from "@/lib/auth-otp";

// The code entry — Figma 237:87 on mobile, 857:131 on desktop: seven boxes
// holding one digit each, 12px radius, 39x48 with a 9px gap on the mobile
// frames and 52x52 with an 18px gap on the desktop ones. Extracted from
// email-otp-form.tsx, where the length was written out five times and the
// "last box" index was a separate hardcoded number.
//
// The behaviours are not decoration — a code arrives by being read off
// another screen or pasted from an email, and both have to work:
//
//   - Paste fills from the box you paste into, and lands the caret on the
//     first box still empty. Pasting the whole code into box 1 is the
//     common case; pasting into a later box is the correction case.
//   - Typing a digit into a filled box replaces it and moves on, rather
//     than being swallowed because the box was "full".
//   - Backspace on an empty box steps back and clears the one before, which
//     is what every OTP field does and what fingers expect.
//   - Arrow keys move between boxes without changing anything.
export function OtpInput({
  value,
  onChange,
  disabled = false,
  invalid = false,
  ariaLabel = "Verification code",
}: {
  value: string;
  onChange: (next: string) => void;
  disabled?: boolean;
  // Draws every box in the error colour — the code was wrong as a whole, so
  // marking one box would be a guess about which digit was the bad one.
  invalid?: boolean;
  ariaLabel?: string;
}) {
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length: OTP_LENGTH }, (_, i) => value[i] ?? "");
  const lastIndex = OTP_LENGTH - 1;

  function focusBox(index: number) {
    refs.current[Math.max(0, Math.min(index, lastIndex))]?.focus();
  }

  // `previous` is what the box already showed. applyBoxInput is what turns
  // a filled box's onChange back into the single replacement digit the
  // typist meant — it lives in lib/auth-otp.ts with its own tests, because
  // the cases it handles ("58" vs "85" depending on where the caret sat)
  // are exactly the ones nobody reproduces by hand.
  function writeAt(index: number, incoming: string, previous = "") {
    const digitsIn = applyBoxInput(previous, incoming);
    if (digitsIn.length === 0) return;
    const next = normalizeOtp(
      `${value.slice(0, index)}${digitsIn}${value.slice(index + digitsIn.length)}`,
    );
    onChange(next);
    focusBox(index + digitsIn.length);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>, index: number) {
    if (event.key === "Backspace") {
      event.preventDefault();
      if (digits[index]) {
        onChange(`${value.slice(0, index)}${value.slice(index + 1)}`);
        return;
      }
      if (index > 0) {
        onChange(`${value.slice(0, index - 1)}${value.slice(index)}`);
        focusBox(index - 1);
      }
      return;
    }
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      focusBox(index - 1);
      return;
    }
    if (event.key === "ArrowRight") {
      event.preventDefault();
      focusBox(index + 1);
    }
  }

  function handlePaste(event: ClipboardEvent<HTMLInputElement>, index: number) {
    event.preventDefault();
    writeAt(index, event.clipboardData.getData("text"));
  }

  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className="flex w-full items-start justify-center gap-[9px] lg:gap-[18px]"
    >
      {digits.map((digit, index) => (
        <input
          key={index}
          ref={(node) => {
            refs.current[index] = node;
          }}
          value={digit}
          disabled={disabled}
          // `inputMode` gets the numeric keypad on mobile; `autoComplete`
          // is what lets iOS and Android offer the code straight from the
          // SMS/email notification instead of making someone memorise it.
          inputMode="numeric"
          autoComplete="one-time-code"
          aria-label={`Digit ${index + 1} of ${OTP_LENGTH}`}
          // Not maxLength={1}: a browser autofilling the whole code writes
          // every digit into the first box at once, and a 1-char cap would
          // throw away all but the first. writeAt spreads it instead.
          onPaste={(event) => handlePaste(event, index)}
          onKeyDown={(event) => handleKeyDown(event, index)}
          onChange={(event) => writeAt(index, event.target.value, digit)}
          className={`h-12 w-[39px] rounded-[12px] border bg-input text-center text-[18px] font-bold text-text outline-none focus:border-accent disabled:opacity-60 lg:h-[52px] lg:w-[52px] lg:text-[17px] ${
            invalid ? "border-error" : "border-border"
          }`}
        />
      ))}
    </div>
  );
}
