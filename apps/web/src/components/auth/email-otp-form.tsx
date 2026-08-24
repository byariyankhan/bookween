"use client";

import { useRouter } from "next/navigation";
import {
  type ClipboardEvent,
  type FormEvent,
  type KeyboardEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import { AnimatedBookLogo } from "@/components/navigation/animated-book-logo";
import { MobileAuthArtwork } from "@/components/auth/mobile-auth-artwork";
import { authClient } from "@/lib/auth-client";

const RESEND_DELAY_SECONDS = 59;

function LoadingSpinner() {
  return (
    <span
      className="size-4 animate-spin rounded-full border-2 border-text/30 border-t-text"
      aria-hidden="true"
    />
  );
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;

  return (
    <p id={id} className="mt-2 text-xs leading-4 text-error">
      {message}
    </p>
  );
}

// The one place a signed-up-but-unverified account can actually clear
// verification — used right after signup (AuthForm already has the email in
// hand) and on the standalone `/verify-email` page `proxy.ts` redirects
// every unverified session to. No "skip" escape hatch: verification is
// mandatory now, not a nudge.
export function EmailOtpForm({
  email,
  isSignup = false,
  onBackToForm,
}: {
  email: string;
  // Signup's own copy ("we sent a code") vs. the standalone page's copy
  // (a returning, still-unverified visitor — nothing was "just sent" from
  // their perspective this session).
  isSignup?: boolean;
  // Only passed by AuthForm's own signup stage — this and that stage live
  // in the same route (/signup), so a navigation back to "/signup" doesn't
  // remount anything and can't reset AuthForm's `stage` state on its own;
  // this callback is what actually gets back to the form. The standalone
  // /verify-email page has no form to go back to, so it doesn't pass one.
  onBackToForm?: () => void;
}) {
  const router = useRouter();
  const [otp, setOtp] = useState("");
  const [otpError, setOtpError] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [resendState, setResendState] = useState<"idle" | "sending" | "sent">("idle");
  const [resendSeconds, setResendSeconds] = useState(RESEND_DELAY_SECONDS);
  const otpInputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const otpDigits = Array.from({ length: 6 }, (_, index) => otp[index] ?? "");
  const resendAvailable = resendSeconds === 0;
  const resendCountdown = `00:${resendSeconds.toString().padStart(2, "0")}`;

  useEffect(() => {
    if (resendAvailable) return;

    const timer = window.setInterval(() => {
      setResendSeconds((current) => Math.max(current - 1, 0));
    }, 1000);

    return () => window.clearInterval(timer);
  }, [resendAvailable]);

  function updateOtpDigit(index: number, value: string) {
    const digits = value.replace(/\D/g, "");
    const nextOtp = `${otp.slice(0, index)}${digits}${otp.slice(index + 1)}`.slice(0, 6);

    setOtp(nextOtp);
    setOtpError(null);

    const nextIndex = Math.min(index + Math.max(digits.length, 1), 5);
    if (digits) {
      otpInputRefs.current[nextIndex]?.focus();
    }
  }

  function handleOtpPaste(index: number, event: ClipboardEvent<HTMLInputElement>) {
    const digits = event.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6 - index);
    if (!digits) return;

    event.preventDefault();
    const nextOtp = `${otp.slice(0, index)}${digits}${otp.slice(index + digits.length)}`.slice(0, 6);
    setOtp(nextOtp);
    setOtpError(null);
    otpInputRefs.current[Math.min(index + digits.length, 5)]?.focus();
  }

  function handleOtpKeyDown(index: number, event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Backspace" && !otpDigits[index] && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    }
  }

  async function handleVerify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setOtpError(null);

    if (otp.trim().length === 0) {
      setOtpError("Enter the code we sent you.");
      return;
    }

    setIsVerifying(true);
    const { error } = await authClient.emailOtp.verifyEmail({
      email,
      otp: otp.trim(),
    });
    setIsVerifying(false);

    if (error) {
      setOtpError(error.message ?? "That code didn't work. Please try again.");
      return;
    }

    router.push("/");
    router.refresh();
  }

  async function handleResendCode() {
    if (!resendAvailable || resendState === "sending") return;

    setResendState("sending");
    const { error } = await authClient.emailOtp.sendVerificationOtp({
      email,
      type: "email-verification",
    });

    if (error) {
      setOtpError(error.message ?? "We couldn't resend the code. Please try again.");
      setResendState("idle");
      return;
    }

    setResendState("sent");
    setResendSeconds(RESEND_DELAY_SECONDS);
  }

  // Two distinct actions, not one shared handler branching on context — the
  // desktop "Log out" button always means "log out and go to /login," full
  // stop, regardless of whether a signup form is available to go back to;
  // only the mobile "back" button should ever use `onBackToForm`. Both
  // still sign out first (there's an active, just-unverified session
  // either way).
  async function handleBackOrLogOut() {
    await authClient.signOut();
    if (onBackToForm) {
      onBackToForm();
      return;
    }
    router.push("/login");
    router.refresh();
  }

  async function handleLogOut() {
    await authClient.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <>
      <MobileAuthArtwork />
      <section className="w-full max-w-[420px]" aria-labelledby="verify-title">
      <div className="mb-3 flex items-center gap-2 lg:hidden">
        <AnimatedBookLogo className="h-6 w-8" />
        <span className="-ml-2 inline-block translate-y-px text-[28px] font-bold leading-none text-text">Bookween</span>
      </div>
      <h1 id="verify-title" className="text-xl font-bold leading-tight text-text lg:text-[28px]">
        Check your email
      </h1>
      <p className="mt-3 text-sm leading-5 text-text-muted">
        <span className="lg:hidden">
          We sent a 6-digit verification code to your email address. Enter it below to verify your account.
        </span>
        <span className="hidden lg:inline">
          {isSignup ? (
          <>
            We sent a 6-digit code to <span className="text-text">{email}</span>. Enter it
            below to verify your account.
          </>
        ) : (
          <>
            <span className="text-text">{email}</span> still needs to be verified before you
            can use bookween. Enter the code we sent, or request a new one below.
          </>
          )}
        </span>
      </p>

      <form id="verify-email-form" className="mt-3 lg:mt-10" noValidate onSubmit={handleVerify}>
        <label className="mb-1.5 hidden text-[13px] font-medium leading-4 text-text-muted lg:block" htmlFor="otp">
          Verification code
        </label>
        <input
          id="otp"
          name="otp"
          inputMode="numeric"
          autoComplete="one-time-code"
          aria-invalid={Boolean(otpError)}
          aria-describedby={otpError ? "otp-error" : undefined}
          className={`hidden h-12 w-full rounded-[8px] border border-text-muted/15 bg-message-input px-4 text-center text-lg tracking-[0.5em] text-text placeholder:text-text-muted/40 focus:border-accent focus:outline-none lg:block ${
            otpError ? "border-error" : ""
          }`}
          placeholder="------"
          maxLength={6}
          value={otp}
          onChange={(event) => {
            setOtp(event.target.value.replace(/[^0-9]/g, ""));
            setOtpError(null);
          }}
        />
        <div className="grid grid-cols-6 gap-2 lg:hidden">
          {otpDigits.map((digit, index) => (
            <input
              key={index}
              ref={(element) => {
                otpInputRefs.current[index] = element;
              }}
              aria-label={`Verification digit ${index + 1}`}
              inputMode="numeric"
              autoComplete={index === 0 ? "one-time-code" : "off"}
              className={`h-12 min-w-0 rounded-control border bg-message-input text-center text-lg font-semibold text-text placeholder:text-text-muted/50 focus:border-accent focus:outline-none ${
                otpError ? "border-error" : "border-text-muted/20"
              }`}
              maxLength={6}
              placeholder="-"
              value={digit}
              onChange={(event) => updateOtpDigit(index, event.target.value)}
              onKeyDown={(event) => handleOtpKeyDown(index, event)}
              onPaste={(event) => handleOtpPaste(index, event)}
            />
          ))}
        </div>
        <FieldError id="otp-error" message={otpError ?? undefined} />

        <button
          type="submit"
          disabled={isVerifying}
          className="mt-6 hidden h-[50px] w-full items-center justify-center gap-2 rounded-[8px] bg-accent text-base font-semibold text-accent-contrast transition-colors hover:bg-accent-hover focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-60 lg:flex"
        >
          {isVerifying && <LoadingSpinner />}
          {isVerifying ? "Verifying..." : "Verify email"}
        </button>
      </form>

      <div className="mt-3 text-center text-[13px] leading-5 lg:mt-6 lg:flex lg:items-center lg:justify-between lg:text-sm">
        <button
          type="button"
          disabled={!resendAvailable || resendState === "sending"}
          onClick={handleResendCode}
          className="font-semibold text-accent transition-colors hover:text-accent-hover disabled:cursor-not-allowed"
        >
          <span className="text-text-muted">Didn&apos;t receive the code? </span>
          {resendState === "sent"
            ? "Code resent"
            : resendState === "sending"
              ? "Sending..."
              : "Resend Code"}
        </button>
        <p className="text-text-muted/60 lg:hidden">
          {resendAvailable ? "You can resend a code now." : `Resend available in ${resendCountdown}`}
        </p>
        <button
          type="submit"
          disabled={isVerifying}
          form="verify-email-form"
          className="mt-3 flex h-[50px] w-full items-center justify-center gap-2 rounded-control bg-accent text-base font-semibold text-accent-contrast transition-colors hover:bg-accent-hover focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-60 lg:hidden"
        >
          {isVerifying && <LoadingSpinner />}
          {isVerifying ? "Verifying..." : "Verify Email"}
        </button>
        <button
          type="button"
          onClick={() => void handleBackOrLogOut()}
          className="mt-4 text-accent transition-colors hover:text-accent-hover lg:hidden"
        >
          {onBackToForm ? "Back to Sign Up" : "Log out"}
        </button>
        <button
          type="button"
          onClick={() => void handleLogOut()}
          className="hidden text-text-muted transition-colors hover:text-text lg:inline"
        >
          Log out
        </button>
      </div>
      </section>
    </>
  );
}
