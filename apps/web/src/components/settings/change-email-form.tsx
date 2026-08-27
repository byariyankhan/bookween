"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { OtpInput } from "@/components/auth/otp-input";
import { OTP_LENGTH } from "@/lib/auth-otp";
import { authClient } from "@/lib/auth-client";

// 11.03 Change Email and 11.04 Verify New Email Code — one screen, two
// steps, because they are one decision.
//
// Founder's flow: the current password, then a code sent to the NEW
// address. The password is what a stolen session cannot supply; the code
// is what proves the new inbox is reachable. The address being left is
// told afterwards and asked for nothing.
export function ChangeEmailForm() {
  const router = useRouter();
  const { data: session } = authClient.useSession();
  const currentEmail = session?.user.email ?? "";

  const [stage, setStage] = useState<"request" | "verify" | "done">("request");
  const [newEmail, setNewEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canRequest =
    /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(newEmail) &&
    newEmail.trim().toLowerCase() !== currentEmail.toLowerCase() &&
    password.length > 0;

  async function request(event: FormEvent) {
    event.preventDefault();
    if (!canRequest || busy) return;
    setBusy(true);
    setError(null);
    const response = await fetch("/api/user/email-change", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ newEmail: newEmail.trim(), password }),
    });
    setBusy(false);
    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      setError(body.error ?? "Couldn't start the change — try again.");
      return;
    }
    // The password is not kept around after it has been spent.
    setPassword("");
    setStage("verify");
  }

  async function verify(event: FormEvent) {
    event.preventDefault();
    if (code.length !== OTP_LENGTH || busy) return;
    setBusy(true);
    setError(null);
    const response = await fetch("/api/user/email-change/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code }),
    });
    setBusy(false);
    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      setError(body.error ?? "That didn't work — try again.");
      setCode("");
      return;
    }
    setStage("done");
    router.refresh();
  }

  if (stage === "done") {
    return (
      <div className="rounded-2xl border border-border bg-card p-5">
        <p className="text-sm font-semibold text-text">Your email address has been changed</p>
        <p className="mt-1.5 text-[13px] leading-5 text-text-muted">
          The account now uses <span className="text-text">{newEmail.trim()}</span>. We sent a
          notice to your old address so it knows — it doesn&apos;t need to do anything. Anything
          signed in elsewhere has been signed out.
        </p>
      </div>
    );
  }

  if (stage === "verify") {
    return (
      <form onSubmit={verify} className="flex flex-col gap-4">
        <div>
          <p className="text-sm font-semibold text-text">Enter the code we sent</p>
          <p className="mt-1.5 text-[13px] leading-5 text-text-muted">
            {/* Deliberately not "we sent a code to X" as a fact — the
                request answers the same whether or not the address was
                usable, so that this cannot be used to ask the site who
                already has an account. */}
            If <span className="text-text">{newEmail.trim()}</span> can be used, a{" "}
            {OTP_LENGTH}-digit code is on its way there. It expires in 15 minutes.
          </p>
        </div>

        <OtpInput value={code} onChange={setCode} />
        {error && <p className="text-[13px] text-error">{error}</p>}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setStage("request");
              setCode("");
              setError(null);
            }}
            className="text-[13px] font-semibold text-text-muted hover:text-text focus-visible:ring-2 focus-visible:ring-accent"
          >
            Use a different address
          </button>
          <button
            type="submit"
            disabled={code.length !== OTP_LENGTH || busy}
            className="rounded-[8px] bg-accent px-5 py-2.5 text-[13px] font-semibold text-accent-contrast transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? "Checking…" : "Change email"}
          </button>
        </div>
      </form>
    );
  }

  return (
    <form onSubmit={request} className="flex flex-col gap-4">
      <p className="text-[13px] leading-5 text-text-muted">
        {currentEmail ? (
          <>
            This account uses <span className="text-text">{currentEmail}</span>. Enter your
            password and the new address — we&apos;ll send a code there to confirm it.
          </>
        ) : (
          "Enter your password and the new address — we'll send a code there to confirm it."
        )}
      </p>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="new-email" className="text-[13px] text-text-muted">
          New email address
        </label>
        <input
          id="new-email"
          type="email"
          autoComplete="email"
          value={newEmail}
          onChange={(event) => setNewEmail(event.target.value)}
          className="h-[42px] rounded-[8px] border border-border bg-message-input px-3.5 text-sm text-text outline-none focus:border-accent"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="email-change-password" className="text-[13px] text-text-muted">
          Current password
        </label>
        <input
          id="email-change-password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className="h-[42px] rounded-[8px] border border-border bg-message-input px-3.5 text-sm text-text outline-none focus:border-accent"
        />
      </div>

      {error && <p className="text-[13px] text-error">{error}</p>}

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={!canRequest || busy}
          className="rounded-[8px] bg-accent px-5 py-2.5 text-[13px] font-semibold text-accent-contrast transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? "Sending…" : "Send code"}
        </button>
      </div>
    </form>
  );
}
