"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

// Client half of /admin/login. Three stages on one screen:
//
//   credentials -> (first run, or an account without 2FA) enroll -> recovery
//   credentials -> dashboard, once 2FA is set up
//
// Deliberately no Better-Auth client anywhere in here: the dashboard's
// credentials are a separate system from site accounts (see admin-auth.ts).
type Stage = "credentials" | "enroll" | "recovery";

type Enrollment = { setupToken: string; secret: string; qrDataUrl: string };

const FIELD_CLASS =
  "rounded-lg border border-border bg-input px-3 py-2.5 text-sm text-text outline-none transition-colors focus:border-accent";

export function AdminLoginForm({ mode }: { mode: "setup" | "login" }) {
  const router = useRouter();
  const [stage, setStage] = useState<Stage>("credentials");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  function finish() {
    router.push("/admin/verification");
    router.refresh();
  }

  async function readError(response: Response) {
    const body = await response.json().catch(() => ({}));
    return typeof body.error === "string" ? body.error : "Something went wrong. Try again.";
  }

  // Shared by first-run claim and the (rare) enroll-an-existing-account path —
  // the server decides which one it is from the credentials.
  async function beginEnrollment(): Promise<boolean> {
    const response = await fetch("/api/admin/auth/setup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    if (!response.ok) {
      setError(await readError(response));
      return false;
    }
    const body = (await response.json()) as Enrollment;
    setEnrollment({ setupToken: body.setupToken, secret: body.secret, qrDataUrl: body.qrDataUrl });
    setCode("");
    setStage("enroll");
    return true;
  }

  async function handleCredentials(event: React.FormEvent) {
    event.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);
    setError(null);
    try {
      if (mode === "setup") {
        await beginEnrollment();
        return;
      }

      const response = await fetch("/api/admin/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, code }),
      });
      if (response.ok) {
        finish();
        return;
      }
      // An account claimed before 2FA existed: password was right, but there
      // is no second factor on file yet, so send them straight into setup.
      if (response.status === 403) {
        const body = await response.json().catch(() => ({}));
        if (body.needsEnrollment) {
          await beginEnrollment();
          return;
        }
      }
      setError(await readError(response));
    } catch {
      setError("Something went wrong. Try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleConfirm(event: React.FormEvent) {
    event.preventDefault();
    if (isSubmitting || !enrollment) return;
    setIsSubmitting(true);
    setError(null);
    try {
      const response = await fetch("/api/admin/auth/setup/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ setupToken: enrollment.setupToken, code }),
      });
      if (!response.ok) {
        setError(await readError(response));
        if (response.status === 410) {
          setStage("credentials");
          setEnrollment(null);
        }
        return;
      }
      const body = (await response.json()) as { recoveryCodes: string[] };
      setRecoveryCodes(body.recoveryCodes);
      setStage("recovery");
    } catch {
      setError("Something went wrong. Try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  if (stage === "recovery") {
    return (
      <div className="mt-6">
        <h2 className="text-base font-semibold">Save your recovery codes</h2>
        <p className="mt-1 text-sm text-text-muted">
          Each code works once, and this is the only time they are shown. Keep them somewhere safe —
          without your authenticator app or one of these, nobody can get into the dashboard.
        </p>
        <ul className="mt-4 grid grid-cols-2 gap-2 rounded-lg border border-border bg-canvas p-4 font-mono text-sm">
          {recoveryCodes.map((recoveryCode) => (
            <li key={recoveryCode}>{recoveryCode}</li>
          ))}
        </ul>
        <button
          type="button"
          onClick={() => navigator.clipboard?.writeText(recoveryCodes.join("\n"))}
          className="mt-3 text-xs font-medium text-accent transition-colors hover:text-accent-hover"
        >
          Copy all
        </button>
        <button
          type="button"
          onClick={finish}
          className="mt-4 w-full rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-accent-hover"
        >
          I&apos;ve saved them — open the dashboard
        </button>
      </div>
    );
  }

  if (stage === "enroll" && enrollment) {
    return (
      <form onSubmit={handleConfirm} className="mt-6 flex flex-col gap-4">
        <div>
          <h2 className="text-base font-semibold">Set up two-factor authentication</h2>
          <p className="mt-1 text-sm text-text-muted">
            Scan this with Google Authenticator, 1Password, or any authenticator app, then enter the
            6-digit code it shows.
          </p>
        </div>
        {/* Rendered by our own server (see the setup route) — the secret is
            never sent to a third-party QR service. */}
        {/* eslint-disable-next-line @next/next/no-img-element -- inline data: URL, nothing for next/image to optimize or fetch */}
        <img
          src={enrollment.qrDataUrl}
          alt="QR code for two-factor authentication setup"
          className="mx-auto size-[240px] rounded-lg bg-white p-2"
        />
        <details className="text-xs text-text-muted">
          <summary className="cursor-pointer">Can&apos;t scan? Enter this key manually</summary>
          <code className="mt-2 block break-all rounded-lg border border-border bg-canvas p-3 font-mono text-[11px] text-text">
            {enrollment.secret}
          </code>
        </details>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">6-digit code</span>
          <input
            inputMode="numeric"
            autoComplete="one-time-code"
            required
            maxLength={6}
            value={code}
            onChange={(event) => setCode(event.target.value)}
            className={`${FIELD_CLASS} text-center font-mono text-lg tracking-[0.4em]`}
          />
        </label>
        {error && <p className="text-sm text-error">{error}</p>}
        <button
          type="submit"
          disabled={isSubmitting}
          className="rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-accent-hover disabled:opacity-60"
        >
          {isSubmitting ? "Verifying…" : "Verify and continue"}
        </button>
      </form>
    );
  }

  return (
    <form onSubmit={handleCredentials} className="mt-6 flex flex-col gap-4">
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">Email</span>
        <input
          type="email"
          required
          autoComplete="username"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className={FIELD_CLASS}
        />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">Password</span>
        <input
          type="password"
          required
          minLength={mode === "setup" ? 10 : undefined}
          autoComplete={mode === "setup" ? "new-password" : "current-password"}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className={FIELD_CLASS}
        />
      </label>
      {mode === "login" && (
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">Authenticator code</span>
          {/* Deliberately NOT `required`: an account claimed before 2FA
              existed has no code to give, and the server answers that case
              with needsEnrollment (see the login route) — an HTML-level
              required attribute would block them from ever submitting. The
              server validates the code either way. */}
          <input
            inputMode="numeric"
            autoComplete="one-time-code"
            value={code}
            onChange={(event) => setCode(event.target.value)}
            className={`${FIELD_CLASS} font-mono tracking-widest`}
            placeholder="123456"
          />
          <span className="text-xs text-text-muted">
            Lost your phone? Enter one of your recovery codes instead. If you haven&apos;t set up
            two-factor authentication yet, leave this blank.
          </span>
        </label>
      )}
      {mode === "setup" && (
        <p className="text-xs text-text-muted">
          At least 10 characters. You&apos;ll set up two-factor authentication on the next step.
        </p>
      )}
      {error && <p className="text-sm text-error">{error}</p>}
      <button
        type="submit"
        disabled={isSubmitting}
        className="mt-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-accent-hover disabled:opacity-60"
      >
        {isSubmitting ? "Please wait…" : mode === "setup" ? "Continue" : "Sign in"}
      </button>
    </form>
  );
}
