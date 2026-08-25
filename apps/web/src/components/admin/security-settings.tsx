"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Mode = "idle" | "password" | "rotate" | "codes";

// The Security card on Settings (Figma 478:395's card language, real
// content): change password, change authenticator (the new-phone path),
// regenerate recovery codes. Every flow re-proves the password plus a
// second factor server-side (stepUpAdmin — lockout-metered), so this UI is
// convenience, never the gate. The authenticator change mirrors first
// enrollment: the old device keeps working until a code from the new one
// confirms the pending secret, and fresh recovery codes are issued (shown
// once) because the old set was scoped to the old device's loss.
export function SecuritySettings({
  email,
  recoveryCodesLeft,
}: {
  email: string;
  recoveryCodesLeft: number;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("idle");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newPasswordRepeat, setNewPasswordRepeat] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Authenticator rotation step 2 state.
  const [rotate, setRotate] = useState<{
    setupToken: string;
    qrDataUrl: string;
    secret: string;
  } | null>(null);
  const [rotateCode, setRotateCode] = useState("");

  // Fresh recovery codes, shown exactly once after rotation/regeneration.
  const [freshCodes, setFreshCodes] = useState<string[] | null>(null);

  function reset(nextMode: Mode) {
    setMode(nextMode);
    setPassword("");
    setCode("");
    setNewPassword("");
    setNewPasswordRepeat("");
    setRotate(null);
    setRotateCode("");
    setFreshCodes(null);
    setError(null);
    setNotice(null);
  }

  async function post(url: string, body: Record<string, string>) {
    setIsSubmitting(true);
    setError(null);
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = (await response.json().catch(() => ({}))) as Record<string, unknown> & {
      error?: string;
    };
    setIsSubmitting(false);
    if (!response.ok) {
      setError(data.error ?? "Something went wrong — try again.");
      return null;
    }
    return data;
  }

  async function submitPasswordChange() {
    if (newPassword !== newPasswordRepeat) {
      setError("The new passwords don't match.");
      return;
    }
    const data = await post("/api/admin/auth/change-password", {
      currentPassword: password,
      code,
      newPassword,
    });
    if (data) {
      reset("idle");
      setNotice("Password changed. Every other session was signed out.");
    }
  }

  async function startRotation() {
    const data = await post("/api/admin/auth/rotate-totp", { currentPassword: password, code });
    if (data) {
      setRotate({
        setupToken: String(data.setupToken),
        qrDataUrl: String(data.qrDataUrl),
        secret: String(data.secret),
      });
      setCode("");
    }
  }

  async function confirmRotation() {
    if (!rotate) return;
    const data = await post("/api/admin/auth/rotate-totp/confirm", {
      setupToken: rotate.setupToken,
      code: rotateCode,
    });
    if (data) {
      setRotate(null);
      setFreshCodes(data.recoveryCodes as string[]);
      router.refresh();
    }
  }

  async function regenerateCodes() {
    const data = await post("/api/admin/auth/regenerate-recovery-codes", {
      currentPassword: password,
      code,
    });
    if (data) {
      setFreshCodes(data.recoveryCodes as string[]);
      router.refresh();
    }
  }

  const inputClass =
    "w-full rounded-lg border border-admin-border bg-admin-sidebar px-3 py-2.5 text-[13px] text-text outline-none placeholder:text-text-muted focus:border-accent";

  const stepUpFields = (
    <>
      <label className="block text-xs font-medium text-text-muted">
        Current password
        <input
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          autoComplete="current-password"
          className={`mt-1.5 ${inputClass}`}
        />
      </label>
      <label className="block text-xs font-medium text-text-muted">
        Authenticator code (or a recovery code)
        <input
          type="text"
          value={code}
          onChange={(event) => setCode(event.target.value)}
          inputMode="numeric"
          autoComplete="one-time-code"
          className={`mt-1.5 ${inputClass}`}
        />
      </label>
    </>
  );

  return (
    <section className="flex flex-col gap-5 rounded-xl border border-admin-border bg-admin-surface p-6">
      <div>
        <h2 className="text-lg font-semibold leading-6 text-text">Account Security</h2>
        <p className="mt-1 text-[13px] text-text-muted">
          {email} · two-factor authentication on ·{" "}
          <span className={recoveryCodesLeft <= 3 ? "font-semibold text-admin-warning" : ""}>
            {recoveryCodesLeft} recovery code{recoveryCodesLeft === 1 ? "" : "s"} left
          </span>
        </p>
      </div>

      {notice && <p className="text-[13px] font-medium text-admin-positive">{notice}</p>}
      {error && <p className="text-[13px] text-admin-danger">{error}</p>}

      {freshCodes ? (
        <div className="flex flex-col gap-3">
          <p className="text-[13px] font-semibold text-text">
            Your new recovery codes — every old code is now void. Store these somewhere safe; they
            won&apos;t be shown again.
          </p>
          <div className="grid grid-cols-2 gap-2 rounded-lg bg-admin-sidebar p-4 font-mono text-[13px] text-text">
            {freshCodes.map((recoveryCode) => (
              <span key={recoveryCode}>{recoveryCode}</span>
            ))}
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void navigator.clipboard.writeText(freshCodes.join("\n"))}
              className="rounded-lg border border-admin-border px-3.5 py-2 text-[12px] font-semibold text-text hover:bg-admin-sidebar"
            >
              Copy all
            </button>
            <button
              type="button"
              onClick={() => reset("idle")}
              className="rounded-lg bg-accent px-3.5 py-2 text-[12px] font-semibold text-accent-contrast hover:bg-accent-hover"
            >
              I&apos;ve saved them
            </button>
          </div>
        </div>
      ) : mode === "idle" ? (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => reset("password")}
            className="rounded-lg border border-admin-border px-4 py-2.5 text-[13px] font-semibold text-text hover:bg-admin-sidebar"
          >
            Change password
          </button>
          <button
            type="button"
            onClick={() => reset("rotate")}
            className="rounded-lg border border-admin-border px-4 py-2.5 text-[13px] font-semibold text-text hover:bg-admin-sidebar"
          >
            Change authenticator
          </button>
          <button
            type="button"
            onClick={() => reset("codes")}
            className="rounded-lg border border-admin-border px-4 py-2.5 text-[13px] font-semibold text-text hover:bg-admin-sidebar"
          >
            New recovery codes
          </button>
        </div>
      ) : mode === "password" ? (
        <div className="flex max-w-[420px] flex-col gap-3">
          {stepUpFields}
          <label className="block text-xs font-medium text-text-muted">
            New password (10+ characters)
            <input
              type="password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              autoComplete="new-password"
              className={`mt-1.5 ${inputClass}`}
            />
          </label>
          <label className="block text-xs font-medium text-text-muted">
            Repeat new password
            <input
              type="password"
              value={newPasswordRepeat}
              onChange={(event) => setNewPasswordRepeat(event.target.value)}
              autoComplete="new-password"
              className={`mt-1.5 ${inputClass}`}
            />
          </label>
          <FormButtons
            submitLabel={isSubmitting ? "Changing…" : "Change password"}
            disabled={isSubmitting}
            onSubmit={() => void submitPasswordChange()}
            onCancel={() => reset("idle")}
          />
        </div>
      ) : mode === "rotate" && rotate ? (
        <div className="flex max-w-[420px] flex-col gap-3">
          <p className="text-[13px] text-text">
            Scan with the NEW device&apos;s authenticator app, then enter the code it shows. The old
            authenticator keeps working until you confirm.
          </p>
          {/* Data URL rendered by our own server — see rotate-totp route. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={rotate.qrDataUrl}
            alt="Scan this QR code with your new authenticator app"
            width={240}
            height={240}
            className="rounded-lg bg-white p-2"
          />
          <details className="text-[12px] text-text-muted">
            <summary className="cursor-pointer font-semibold">Can&apos;t scan? Enter the key manually</summary>
            <code className="mt-1 block break-all font-mono text-text">{rotate.secret}</code>
          </details>
          <label className="block text-xs font-medium text-text-muted">
            Code from the new authenticator
            <input
              type="text"
              value={rotateCode}
              onChange={(event) => setRotateCode(event.target.value)}
              inputMode="numeric"
              autoComplete="one-time-code"
              className={`mt-1.5 ${inputClass}`}
            />
          </label>
          <FormButtons
            submitLabel={isSubmitting ? "Confirming…" : "Confirm new authenticator"}
            disabled={isSubmitting}
            onSubmit={() => void confirmRotation()}
            onCancel={() => reset("idle")}
          />
        </div>
      ) : (
        <div className="flex max-w-[420px] flex-col gap-3">
          <p className="text-[13px] text-text-muted">
            {mode === "rotate"
              ? "Moving to a new phone? Prove it's you first — lost the old phone entirely? Use a recovery code below."
              : "This voids every existing recovery code and issues ten fresh ones."}
          </p>
          {stepUpFields}
          <FormButtons
            submitLabel={
              isSubmitting ? "Verifying…" : mode === "rotate" ? "Continue" : "Generate new codes"
            }
            disabled={isSubmitting}
            onSubmit={() => void (mode === "rotate" ? startRotation() : regenerateCodes())}
            onCancel={() => reset("idle")}
          />
        </div>
      )}
    </section>
  );
}

function FormButtons({
  submitLabel,
  disabled,
  onSubmit,
  onCancel,
}: {
  submitLabel: string;
  disabled: boolean;
  onSubmit: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="flex gap-2">
      <button
        type="button"
        disabled={disabled}
        onClick={onCancel}
        className="flex-1 rounded-lg border border-admin-border py-2.5 text-[13px] font-semibold text-text hover:bg-admin-sidebar disabled:opacity-60"
      >
        Cancel
      </button>
      <button
        type="button"
        disabled={disabled}
        onClick={onSubmit}
        className="flex-1 rounded-lg bg-accent py-2.5 text-[13px] font-semibold text-accent-contrast hover:bg-accent-hover disabled:opacity-60"
      >
        {submitLabel}
      </button>
    </div>
  );
}
