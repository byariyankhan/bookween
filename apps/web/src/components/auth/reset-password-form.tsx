"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { type FormEvent, useState } from "react";
import { AnimatedBookLogo } from "@/components/navigation/animated-book-logo";
import { EyeIcon, EyeOffIcon } from "@/components/ui/icons";
import { authClient } from "@/lib/auth-client";

export function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isComplete, setIsComplete] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) {
      setError("This reset link is invalid or has expired.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    setError("");
    setIsSubmitting(true);
    const result = await authClient.resetPassword({ newPassword: password, token });
    setIsSubmitting(false);

    if (result.error) {
      setError(result.error.message ?? "Unable to reset your password. Please request a new link.");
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
      <h1 className="text-[22px] font-bold leading-7 text-text">Create a new password</h1>
      <p className="mt-2 text-sm leading-5 text-text-muted">Choose a new password with at least 8 characters.</p>

      {isComplete ? (
        <div className="mt-7 rounded-card border border-accent/30 bg-accent/10 p-4 text-sm leading-5 text-body">
          Your password has been reset. You can now log in.
        </div>
      ) : (
        <form className="mt-7" noValidate onSubmit={handleSubmit}>
          <label className="mb-2 block text-[13px] font-semibold leading-4 text-body" htmlFor="new-password">
            New password
          </label>
          <div className="relative">
            <input
              id="new-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              aria-invalid={Boolean(error)}
              aria-describedby={error ? "new-password-error" : undefined}
              className={`h-12 w-full rounded-control border bg-input px-4 pr-12 text-sm text-text outline-none transition-colors placeholder:text-text-muted/45 focus:border-accent ${error ? "border-error" : "border-text-muted/25"}`}
              placeholder="Create a password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
            <button
              type="button"
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-3 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full text-text-muted hover:bg-surface-hover hover:text-text focus-visible:ring-2 focus-visible:ring-accent"
              onClick={() => setShowPassword((value) => !value)}
            >
              {showPassword ? <EyeOffIcon className="size-5" /> : <EyeIcon className="size-5" />}
            </button>
          </div>
          {error && <p id="new-password-error" role="alert" className="mt-2 text-xs text-error">{error}</p>}
          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-3 flex h-[52px] w-full items-center justify-center rounded-control bg-accent text-sm font-semibold text-accent-contrast transition-colors hover:bg-accent-hover focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? "Saving..." : "Reset Password"}
          </button>
        </form>
      )}

      <p className="mt-3 text-center text-[13px] font-medium leading-4">
        <Link href="/login" className="text-accent transition-colors hover:text-accent-hover">Back to Log In</Link>
      </p>
    </section>
  );
}
