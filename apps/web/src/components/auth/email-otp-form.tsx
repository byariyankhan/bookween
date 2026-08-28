"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { FormButton } from "@/components/ui/form-button";
import { AuthShell } from "@/components/auth/auth-shell";
import { OtpInput } from "@/components/auth/otp-input";
import { authClient } from "@/lib/auth-client";
import {
  formatCountdown,
  OTP_LENGTH,
  OTP_MAX_ATTEMPTS,
  OTP_RESEND_SECONDS,
} from "@/lib/auth-otp";

// Figma 01.03 (Verify Email) and 01.09 (the state after the code is gone).
//
// The one place a signed-up-but-unverified account can clear verification —
// used right after signup (AuthForm already has the email in hand) and on
// the standalone /verify-email page that proxy.ts redirects every unverified
// session to. No "skip" escape hatch: verification is mandatory, not a nudge.
export function EmailOtpForm({
  email,
  isSignup = false,
  onBackToForm,
}: {
  email: string;
  // Signup's own copy ("we just sent a code") vs. the standalone page's
  // copy — a returning, still-unverified visitor had nothing sent to them
  // this session, so telling them one is waiting would be wrong.
  isSignup?: boolean;
  // Only passed by AuthForm's own signup stage. That stage and this form
  // live in the same route (/signup), so navigating to "/signup" remounts
  // nothing and cannot reset AuthForm's `stage` on its own; this callback
  // is what actually gets back to the form. The standalone /verify-email
  // page has no form behind it, so it passes none.
  onBackToForm?: () => void;
}) {
  const router = useRouter();
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [resendState, setResendState] = useState<"idle" | "sending" | "sent">("idle");
  // Signup has just sent one; arriving later has not, so the button is live
  // immediately for someone who came back to an old, expired code.
  const [secondsLeft, setSecondsLeft] = useState(isSignup ? OTP_RESEND_SECONDS : 0);
  // 01.09: the server discarded the code — expired, already spent, or three
  // wrong tries. There is nothing left to correct, so it is its own screen
  // rather than an error message above an input that can no longer work.
  const [isCodeDead, setIsCodeDead] = useState(false);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setTimeout(() => setSecondsLeft((current) => current - 1), 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft]);

  async function handleVerify(event: FormEvent) {
    event.preventDefault();
    if (otp.length !== OTP_LENGTH) {
      setError(`Enter all ${OTP_LENGTH} digits.`);
      return;
    }

    setIsBusy(true);
    setError("");
    const { error: verifyError } = await authClient.emailOtp.verifyEmail({ email, otp });
    setIsBusy(false);

    if (verifyError) {
      const message = verifyError.message ?? "";
      if (/expired|too many|attempts/i.test(message)) {
        setIsCodeDead(true);
        return;
      }
      setError(message || "That code didn't work. Please try again.");
      return;
    }

    router.push("/");
    router.refresh();
  }

  async function sendCode() {
    if (resendState === "sending") return false;

    setResendState("sending");
    const { error: resendError } = await authClient.emailOtp.sendVerificationOtp({
      email,
      type: "email-verification",
    });

    if (resendError) {
      setError(resendError.message ?? "We couldn't send a code. Please try again.");
      setResendState("idle");
      return false;
    }

    setResendState("sent");
    setSecondsLeft(OTP_RESEND_SECONDS);
    setIsCodeDead(false);
    setOtp("");
    setError("");
    return true;
  }

  // Two distinct actions, not one handler branching on context. "Back to
  // Sign Up" returns to a form that is still on screen behind this stage;
  // "Log out" always means log out and go to /login, whether or not a form
  // exists to go back to. Both sign out first — there is a live,
  // just-unverified session either way.
  async function handleBackOrLogOut() {
    await authClient.signOut();
    if (onBackToForm) {
      onBackToForm();
      return;
    }
    router.push("/login");
    router.refresh();
  }

  // 01.09 — the code is gone.
  if (isCodeDead) {
    return (
      <AuthShell
        heading="That code no longer works"
        subtitle={`Verification codes last five minutes, and stop working after ${OTP_MAX_ATTEMPTS} wrong tries. Send yourself a new one and it will arrive in a moment.`}
        footer={
          <button
            type="button"
            onClick={() => void handleBackOrLogOut()}
            className="text-[13px] font-semibold text-accent"
          >
            {onBackToForm ? "Back to Sign Up" : "Log out"}
          </button>
        }
      >
        {/* Same destructive treatment as 01.08, for the same reason — the
            desktop frame (857:178) draws this card red-on-red rather than
            on the neutral input surface. It carries no alert disc, which is
            the one difference between the two frames. */}
        <div className="rounded-[14px] border border-error bg-error/15 px-4 py-3">
          <p className="text-[13px] font-semibold text-text">Code expired or already used</p>
          <p className="mt-1 text-xs leading-[17px] text-text-muted">
            Your account is untouched — it just still needs verifying before you can use
            Bookween.
          </p>
        </div>
        {error ? <p className="text-xs text-error">{error}</p> : null}
        <FormButton
          type="button"
          disabled={resendState === "sending"}
          onClick={() => void sendCode()}
        >
          {resendState === "sending" ? "Sending…" : "Send New Code"}
        </FormButton>
      </AuthShell>
    );
  }

  // 01.03 — Verify Email.
  return (
    <AuthShell
      heading="Check your email"
      subtitle={
        isSignup ? (
          <>
            We sent a {OTP_LENGTH}-digit code to{" "}
            <span className="text-text">{email}</span>. It is good for five minutes.
          </>
        ) : (
          <>
            <span className="text-text">{email}</span> still needs verifying before you can use
            Bookween. Enter the code we sent, or ask for a new one.
          </>
        )
      }
      footer={
        <button
          type="button"
          onClick={() => void handleBackOrLogOut()}
          className="text-[13px] font-semibold text-accent"
        >
          {onBackToForm ? "Back to Sign Up" : "Log out"}
        </button>
      }
    >
      <form onSubmit={handleVerify} className="flex w-full flex-col gap-3" noValidate>
        <OtpInput
          value={otp}
          onChange={(next) => {
            setOtp(next);
            setError("");
          }}
          invalid={Boolean(error)}
          disabled={isBusy}
          ariaLabel="Email verification code"
        />
        {error ? <p className="text-center text-xs text-error">{error}</p> : null}

        <div className="flex flex-col items-center gap-1.5">
          <div className="flex items-center gap-1.5 text-[13px]">
            <span className="text-text-muted">Didn&apos;t receive the code?</span>
            <button
              type="button"
              disabled={secondsLeft > 0 || resendState === "sending"}
              onClick={() => void sendCode()}
              className="font-semibold text-accent disabled:opacity-50"
            >
              {resendState === "sending"
                ? "Sending…"
                : resendState === "sent"
                  ? "Code resent"
                  : "Resend Code"}
            </button>
          </div>
          {secondsLeft > 0 ? (
            <p className="text-xs text-text-muted">
              Resend available in {formatCountdown(secondsLeft)}
            </p>
          ) : null}
        </div>

        <FormButton type="submit" disabled={isBusy || otp.length !== OTP_LENGTH}>
          {isBusy ? "Verifying…" : "Verify Email"}
        </FormButton>
      </form>
    </AuthShell>
  );
}
