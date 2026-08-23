"use client";

import Link from "next/link";
import { type FormEvent, useState } from "react";
import { AnimatedBookLogo } from "@/components/navigation/animated-book-logo";
import { authClient } from "@/lib/auth-client";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isComplete, setIsComplete] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalizedEmail = email.trim();

    if (!emailPattern.test(normalizedEmail)) {
      setError("Enter a valid email address.");
      return;
    }

    setError("");
    setIsSubmitting(true);
    const result = await authClient.requestPasswordReset({
      email: normalizedEmail,
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setIsSubmitting(false);

    if (result.error) {
      setError(result.error.message ?? "Unable to send the reset link. Please try again.");
      return;
    }

    setIsComplete(true);
  }

  return (
    <section className="relative z-10 w-full max-w-[327px] lg:max-w-[420px]">
      <div className="mb-4 flex items-center gap-2">
        <AnimatedBookLogo className="h-6 w-8" />
        <span className="-ml-2 inline-block translate-y-px text-xl font-bold leading-none text-text">Bookween</span>
      </div>
      <h1 className="text-[22px] font-bold leading-7 text-text">Forgot password?</h1>
      <p className="mt-2 text-sm leading-5 text-text-muted">
        Enter the email address associated with your account and we&apos;ll send you a link to reset your password.
      </p>

      {isComplete ? (
        <div className="mt-7 rounded-card border border-accent/30 bg-accent/10 p-4 text-sm leading-5 text-body">
          If an account matches this email address, a reset link is on its way.
        </div>
      ) : (
        <form className="mt-4" noValidate onSubmit={handleSubmit}>
          <label className="mb-2 block text-[13px] font-semibold leading-4 text-body" htmlFor="reset-email">
            Email
          </label>
          <input
            id="reset-email"
            name="email"
            type="email"
            autoComplete="email"
            aria-invalid={Boolean(error)}
            aria-describedby={error ? "reset-email-error" : undefined}
            className={`h-12 w-full rounded-control border bg-input px-4 text-sm text-text outline-none transition-colors placeholder:text-text-muted/45 focus:border-accent ${error ? "border-error" : "border-text-muted/25"}`}
            placeholder="you@example.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          {error && <p id="reset-email-error" role="alert" className="mt-2 text-xs text-error">{error}</p>}
          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-3 flex h-[52px] w-full items-center justify-center rounded-control bg-accent text-sm font-semibold text-accent-contrast transition-colors hover:bg-accent-hover focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? "Sending..." : "Send Reset Link"}
          </button>
        </form>
      )}

      <p className="mt-3 text-center text-[13px] font-medium leading-4">
        <Link href="/login" className="text-accent transition-colors hover:text-accent-hover">
          Back to Log In
        </Link>
      </p>
    </section>
  );
}
