"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { authClient } from "@/lib/auth-client";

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
}: {
  email: string;
  // Signup's own copy ("we sent a code") vs. the standalone page's copy
  // (a returning, still-unverified visitor — nothing was "just sent" from
  // their perspective this session).
  isSignup?: boolean;
}) {
  const router = useRouter();
  const [otp, setOtp] = useState("");
  const [otpError, setOtpError] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [resendState, setResendState] = useState<"idle" | "sending" | "sent">("idle");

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
    setResendState("sending");
    await authClient.emailOtp.sendVerificationOtp({
      email,
      type: "email-verification",
    });
    setResendState("sent");
  }

  async function handleLogOut() {
    await authClient.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <section className="w-full max-w-[420px]" aria-labelledby="verify-title">
      <h1 id="verify-title" className="text-[28px] font-bold leading-tight text-text">
        Check your email
      </h1>
      <p className="mt-3 text-sm leading-5 text-text-muted">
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
      </p>

      <form className="mt-10" noValidate onSubmit={handleVerify}>
        <label className="mb-1.5 block text-[13px] font-medium leading-4 text-text-muted" htmlFor="otp">
          Verification code
        </label>
        <input
          id="otp"
          name="otp"
          inputMode="numeric"
          autoComplete="one-time-code"
          aria-invalid={Boolean(otpError)}
          aria-describedby={otpError ? "otp-error" : undefined}
          className={`h-12 w-full rounded-[8px] border border-text-muted/15 bg-message-input px-4 text-center text-lg tracking-[0.5em] text-text placeholder:text-text-muted/40 focus:border-accent focus:outline-none ${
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
        <FieldError id="otp-error" message={otpError ?? undefined} />

        <button
          type="submit"
          disabled={isVerifying}
          className="mt-6 flex h-[50px] w-full items-center justify-center gap-2 rounded-[8px] bg-accent text-base font-semibold text-accent-contrast transition-colors hover:bg-accent-hover focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isVerifying && <LoadingSpinner />}
          {isVerifying ? "Verifying..." : "Verify email"}
        </button>
      </form>

      <div className="mt-6 flex items-center justify-between text-sm leading-5">
        <button
          type="button"
          disabled={resendState === "sending"}
          onClick={handleResendCode}
          className="font-semibold text-accent transition-colors hover:text-accent-hover disabled:opacity-60"
        >
          {resendState === "sent"
            ? "Code resent"
            : resendState === "sending"
              ? "Sending..."
              : "Resend code"}
        </button>
        <button
          type="button"
          onClick={() => void handleLogOut()}
          className="text-text-muted transition-colors hover:text-text"
        >
          Log out
        </button>
      </div>
    </section>
  );
}
