"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { FormButton } from "@/components/ui/form-button";
import { Field } from "@/components/ui/field";
import { AuthShell } from "@/components/auth/auth-shell";
import { OtpInput } from "@/components/auth/otp-input";
import { authClient } from "@/lib/auth-client";
import { formatCountdown, OTP_LENGTH, OTP_RESEND_SECONDS } from "@/lib/auth-otp";

// The whole password reset, Figma 01.04 through 01.08, as one component
// holding four steps.
//
// One component because the code must never leave memory. The flow it
// replaces mailed a link carrying a token, so the secret travelled in a URL
// — through the address bar, browser history, and any Referer header a
// later navigation sent. A code typed on the screen that asked for it goes
// nowhere but the request that spends it. That is the point of the switch
// (founder, 2026-08-27: OTP, not links), and putting the code in a query
// parameter between two routes would hand the property straight back.
type Step = "email" | "code" | "password" | "done";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 8;

// The rules shown live on 01.06/01.10. Each carries its own test, so the
// list a reader ticks off and the check that actually runs cannot drift.
const PASSWORD_RULES = [
  { label: `At least ${MIN_PASSWORD} characters`, test: (v: string) => v.length >= MIN_PASSWORD },
  { label: "One letter", test: (v: string) => /[a-zA-Z]/.test(v) },
  { label: "One number", test: (v: string) => /\d/.test(v) },
] as const;

export function PasswordResetFlow() {
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);
  // 01.08: the code was rejected as expired or already spent, which needs a
  // different screen from "you typed it wrong" — there is nothing to correct.
  const [isCodeDead, setIsCodeDead] = useState(false);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setTimeout(() => setSecondsLeft((current) => current - 1), 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft]);

  async function sendCode(target: string) {
    setIsBusy(true);
    setError("");
    const result = await authClient.forgetPassword.emailOtp({ email: target });
    setIsBusy(false);
    if (result.error) {
      setError(result.error.message ?? "Could not send the code. Try again.");
      return false;
    }
    setSecondsLeft(OTP_RESEND_SECONDS);
    setIsCodeDead(false);
    setCode("");
    return true;
  }

  async function handleEmail(event: FormEvent) {
    event.preventDefault();
    const trimmed = email.trim();
    if (!EMAIL_PATTERN.test(trimmed)) {
      setError("Enter a valid email address.");
      return;
    }
    setEmail(trimmed);
    if (await sendCode(trimmed)) setStep("code");
  }

  async function handleCode(event: FormEvent) {
    event.preventDefault();
    if (code.length !== OTP_LENGTH) {
      setError(`Enter all ${OTP_LENGTH} digits.`);
      return;
    }
    setIsBusy(true);
    setError("");
    // Checked rather than spent: this endpoint validates without consuming,
    // so the same code still works for the reset on the next step. It is
    // what lets the design have a separate "verify code" screen at all.
    const result = await authClient.emailOtp.checkVerificationOtp({
      email,
      otp: code,
      type: "forget-password",
    });
    setIsBusy(false);
    if (result.error) {
      // Three wrong tries and the server discards the code, so there is
      // nothing left to retype — that is a different screen, not an error
      // message on this one.
      const message = result.error.message ?? "";
      if (/expired|invalid|too many|attempts/i.test(message)) {
        setIsCodeDead(true);
        return;
      }
      setError(message || "That code did not work.");
      return;
    }
    setStep("password");
  }

  async function handlePassword(event: FormEvent) {
    event.preventDefault();
    const failing = PASSWORD_RULES.find((rule) => !rule.test(password));
    if (failing) {
      setError(`Password needs: ${failing.label.toLowerCase()}.`);
      return;
    }
    if (password !== confirm) {
      setError("Both passwords must match.");
      return;
    }
    setIsBusy(true);
    setError("");
    const result = await authClient.emailOtp.resetPassword({ email, otp: code, password });
    setIsBusy(false);
    if (result.error) {
      const message = result.error.message ?? "";
      if (/expired|invalid|too many|attempts/i.test(message)) {
        setIsCodeDead(true);
        return;
      }
      setError(message || "Could not reset the password.");
      return;
    }
    setStep("done");
  }

  // 01.08 — Reset code invalid or expired.
  if (isCodeDead) {
    return (
      <AuthShell
        heading="That code no longer works"
        subtitle="Reset codes last five minutes, and stop working after three wrong tries. Send yourself a new one and it will arrive in a moment."
        footer={
          <Link href="/login" className="text-[13px] font-semibold text-accent">
            Back to log in
          </Link>
        }
      >
        {/* The desktop frame (857:235) draws this on the file's destructive
            treatment — a red-tinted fill on a red border — rather than the
            neutral input surface the mobile pass shipped. Taken as the
            correct one for both widths: this card IS the error, and the
            same red-on-red is what 663:85 established as the house
            destructive style. */}
        <div className="flex items-start gap-3 rounded-[14px] border border-error bg-error/15 px-4 py-3">
          <span
            aria-hidden="true"
            className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full bg-error/20 text-lg font-bold text-error"
          >
            !
          </span>
          <div>
            <p className="text-[13px] font-semibold text-text">Code expired or already used</p>
            <p className="mt-1 text-xs leading-[17px] text-text-muted">
              Nothing has changed on your account, and your old password still works.
            </p>
          </div>
        </div>
        {error ? <p className="text-xs text-error">{error}</p> : null}
        <FormButton
          type="button"
          disabled={isBusy}
          onClick={() => {
            void (async () => {
              if (await sendCode(email)) setStep("code");
            })();
          }}
        >
          {isBusy ? "Sending…" : "Send New Code"}
        </FormButton>
      </AuthShell>
    );
  }

  // 01.07 — Password reset success.
  if (step === "done") {
    return (
      <AuthShell heading="Password updated">
        <div className="flex flex-col items-center gap-4 py-2">
          <span
            aria-hidden="true"
            className="flex size-[88px] items-center justify-center rounded-full bg-accent/20 text-[38px] text-accent"
          >
            ✓
          </span>
          <p className="text-center text-sm leading-5 text-text-secondary">
            Your password has been changed. Everywhere you were signed in has been signed out,
            so use the new password from here.
          </p>
        </div>
        <Link href="/login" className="w-full">
          <FormButton type="button">Back to Log In</FormButton>
        </Link>
      </AuthShell>
    );
  }

  // 01.06 / 01.10 — Choose a new password.
  if (step === "password") {
    return (
      <AuthShell
        heading="Choose a new password"
        subtitle="Pick something you have not used on Bookween before."
      >
        <form onSubmit={handlePassword} className="flex w-full flex-col gap-4" noValidate>
          <Field
            id="new-password"
            label="New password"
            type="password"
            autoComplete="new-password"
            placeholder="Enter a new password"
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              setError("");
            }}
          />
          <Field
            id="confirm-password"
            label="Confirm password"
            type="password"
            autoComplete="new-password"
            placeholder="Enter it again"
            value={confirm}
            onChange={(event) => {
              setConfirm(event.target.value);
              setError("");
            }}
            error={error || undefined}
          />

          <div className="rounded-[12px] border border-border bg-input px-4 py-3">
            <p className="text-xs font-bold text-text-secondary">Your password needs</p>
            <ul className="mt-2 flex flex-col gap-1.5">
              {PASSWORD_RULES.map((rule) => {
                const met = rule.test(password);
                return (
                  <li key={rule.label} className="flex items-center gap-2 text-xs">
                    <span
                      aria-hidden="true"
                      className={met ? "text-accent-bright" : "text-text-faint"}
                    >
                      {met ? "✓" : "○"}
                    </span>
                    <span className={met ? "text-text-secondary" : "text-text-muted"}>
                      {rule.label}
                    </span>
                    {/* The tick is colour plus a changed glyph, never colour
                        alone — the two states have to be distinguishable
                        without seeing the difference between grey and green. */}
                    <span className="sr-only">{met ? " — met" : " — not met yet"}</span>
                  </li>
                );
              })}
            </ul>
          </div>

          <FormButton type="submit" disabled={isBusy}>
            {isBusy ? "Saving…" : "Reset Password"}
          </FormButton>
        </form>
      </AuthShell>
    );
  }

  // 01.05 — Verify reset code.
  if (step === "code") {
    return (
      <AuthShell
        heading="Enter your reset code"
        subtitle={`We sent a ${OTP_LENGTH}-digit code to ${email}. It is good for five minutes.`}
        footer={
          <button
            type="button"
            onClick={() => {
              setStep("email");
              setError("");
            }}
            className="text-[13px] font-semibold text-accent"
          >
            Use a different email
          </button>
        }
      >
        <form onSubmit={handleCode} className="flex w-full flex-col gap-3" noValidate>
          <OtpInput
            value={code}
            onChange={(next) => {
              setCode(next);
              setError("");
            }}
            invalid={Boolean(error)}
            disabled={isBusy}
            ariaLabel="Password reset code"
          />
          {error ? <p className="text-center text-xs text-error">{error}</p> : null}

          <div className="flex flex-col items-center gap-1.5">
            <div className="flex items-center gap-1.5 text-[13px]">
              <span className="text-text-muted">Didn&apos;t receive the code?</span>
              <button
                type="button"
                disabled={secondsLeft > 0 || isBusy}
                onClick={() => void sendCode(email)}
                className="font-semibold text-accent disabled:opacity-50"
              >
                Resend Code
              </button>
            </div>
            {secondsLeft > 0 ? (
              <p className="text-xs text-text-muted">
                Resend available in {formatCountdown(secondsLeft)}
              </p>
            ) : null}
          </div>

          <FormButton type="submit" disabled={isBusy || code.length !== OTP_LENGTH}>
            {isBusy ? "Checking…" : "Verify Code"}
          </FormButton>
        </form>
      </AuthShell>
    );
  }

  // 01.04 — Forgot password.
  return (
    <AuthShell
      heading="Forgot your password?"
      subtitle="Enter the email on your account and we'll send you a code to set a new password."
      footer={
        <Link href="/login" className="text-[13px] font-semibold text-accent">
          Back to log in
        </Link>
      }
    >
      <form onSubmit={handleEmail} className="flex w-full flex-col gap-4" noValidate>
        <Field
          id="reset-email"
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
            setError("");
          }}
          error={error || undefined}
        />
        <FormButton type="submit" disabled={isBusy}>
          {isBusy ? "Sending…" : "Send Code"}
        </FormButton>
      </form>
    </AuthShell>
  );
}
