"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

// Team & Access (client half): the add-admin form and per-row removal.
// Both actions require step-up (the CALLER's password + a live
// authenticator or recovery code) — the fields are right in the form, and
// the server re-proves them via stepUpAdmin regardless of anything here.
// The rows themselves are server-rendered by the page; this component only
// hosts the two mutating flows.

type TeamMember = {
  id: string;
  email: string;
  createdAt: string;
  enrolled: boolean;
  isSelf: boolean;
};

export function TeamManager({ members }: { members: TeamMember[] }) {
  const router = useRouter();
  const [mode, setMode] = useState<"idle" | "add" | "remove">("idle");
  const [removeTarget, setRemoveTarget] = useState<TeamMember | null>(null);
  const [newEmail, setNewEmail] = useState("");
  const [tempPassword, setTempPassword] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [addedEmail, setAddedEmail] = useState<string | null>(null);

  function reset(nextMode: "idle" | "add") {
    setMode(nextMode);
    setRemoveTarget(null);
    setNewEmail("");
    setTempPassword("");
    setPassword("");
    setCode("");
    setError(null);
    if (nextMode !== "idle") setAddedEmail(null);
  }

  function startRemove(member: TeamMember) {
    reset("idle");
    setMode("remove");
    setRemoveTarget(member);
    setAddedEmail(null);
  }

  async function submit(url: string, method: "POST" | "DELETE", body: object): Promise<boolean> {
    setIsSubmitting(true);
    setError(null);
    const response = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    setIsSubmitting(false);
    if (!response.ok) {
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      setError(data.error ?? "Something went wrong.");
      return false;
    }
    return true;
  }

  async function handleAdd(event: React.FormEvent) {
    event.preventDefault();
    if (isSubmitting) return;
    const ok = await submit("/api/admin/team", "POST", {
      email: newEmail,
      tempPassword,
      password,
      code,
    });
    if (!ok) return;
    reset("idle");
    setAddedEmail(newEmail.trim().toLowerCase());
    router.refresh();
  }

  async function handleRemove(event: React.FormEvent) {
    event.preventDefault();
    if (isSubmitting || !removeTarget) return;
    const ok = await submit(`/api/admin/team/${removeTarget.id}`, "DELETE", { password, code });
    if (!ok) return;
    reset("idle");
    router.refresh();
  }

  const stepUpFields = (
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="flex flex-col gap-1.5 text-[12px] font-semibold text-text-muted">
        Your password
        <input
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          autoComplete="current-password"
          required
          className="rounded-lg border border-admin-border bg-canvas px-3 py-2 text-[13px] font-normal text-text outline-none focus:border-accent"
        />
      </label>
      <label className="flex flex-col gap-1.5 text-[12px] font-semibold text-text-muted">
        Your authenticator code (or a recovery code)
        <input
          type="text"
          value={code}
          onChange={(event) => setCode(event.target.value)}
          autoComplete="one-time-code"
          required
          className="rounded-lg border border-admin-border bg-canvas px-3 py-2 text-[13px] font-normal text-text outline-none focus:border-accent"
        />
      </label>
    </div>
  );

  return (
    <div className="flex flex-col gap-4">
      {addedEmail && mode === "idle" && (
        <div className="rounded-xl border border-accent/40 bg-accent/8 p-4 text-[13px] leading-5 text-text">
          <p className="font-semibold">Admin account created for {addedEmail}.</p>
          <p className="mt-1 text-text-muted">
            Hand them the temporary password over a secure channel (never chat logs or email). At
            their first sign-in the dashboard walks them through setting up their own
            authenticator and issues their own recovery codes — you never see either. Tell them to
            change the temporary password in Settings right after.
          </p>
        </div>
      )}

      {mode === "idle" && (
        <div>
          <button
            type="button"
            onClick={() => reset("add")}
            className="rounded-lg bg-accent px-4 py-2 text-[13px] font-semibold text-accent-contrast hover:bg-accent-hover"
          >
            + Add admin
          </button>
        </div>
      )}

      {mode === "add" && (
        <form
          onSubmit={handleAdd}
          className="flex flex-col gap-4 rounded-xl border border-admin-border bg-admin-surface p-5"
        >
          <h3 className="text-[15px] font-bold text-text">Add a dashboard admin</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5 text-[12px] font-semibold text-text-muted">
              New admin&apos;s email
              <input
                type="email"
                value={newEmail}
                onChange={(event) => setNewEmail(event.target.value)}
                required
                className="rounded-lg border border-admin-border bg-canvas px-3 py-2 text-[13px] font-normal text-text outline-none focus:border-accent"
              />
            </label>
            <label className="flex flex-col gap-1.5 text-[12px] font-semibold text-text-muted">
              Temporary password (10+ characters)
              <input
                type="text"
                value={tempPassword}
                onChange={(event) => setTempPassword(event.target.value)}
                minLength={10}
                required
                className="rounded-lg border border-admin-border bg-canvas px-3 py-2 text-[13px] font-normal text-text outline-none focus:border-accent"
              />
            </label>
          </div>
          {stepUpFields}
          {error && <p className="text-[12px] text-admin-danger">{error}</p>}
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-lg bg-accent px-4 py-2 text-[13px] font-semibold text-accent-contrast hover:bg-accent-hover disabled:opacity-60"
            >
              {isSubmitting ? "Creating…" : "Create admin account"}
            </button>
            <button
              type="button"
              onClick={() => reset("idle")}
              className="rounded-lg border border-admin-border px-4 py-2 text-[13px] font-semibold text-text-muted hover:text-text"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {mode === "remove" && removeTarget && (
        <form
          onSubmit={handleRemove}
          className="flex flex-col gap-4 rounded-xl border border-admin-danger/40 bg-admin-surface p-5"
        >
          <h3 className="text-[15px] font-bold text-text">
            Remove {removeTarget.email} from the dashboard?
          </h3>
          <p className="text-[13px] leading-5 text-text-muted">
            Their sessions end immediately and their sign-in stops working. This only affects the
            dashboard — it never touches any bookween.com account.
          </p>
          {stepUpFields}
          {error && <p className="text-[12px] text-admin-danger">{error}</p>}
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-lg bg-admin-danger px-4 py-2 text-[13px] font-semibold text-white hover:opacity-90 disabled:opacity-60"
            >
              {isSubmitting ? "Removing…" : "Remove admin"}
            </button>
            <button
              type="button"
              onClick={() => reset("idle")}
              className="rounded-lg border border-admin-border px-4 py-2 text-[13px] font-semibold text-text-muted hover:text-text"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="overflow-x-auto rounded-xl border border-admin-border bg-admin-surface">
        <table className="w-full min-w-[640px] border-collapse text-left">
          <thead>
            <tr className="border-b border-admin-border text-[13px] font-semibold text-text-muted">
              <th scope="col" className="py-3.5 pl-5 pr-4 font-semibold">Email</th>
              <th scope="col" className="w-[140px] py-3.5 pr-4 font-semibold">Added</th>
              <th scope="col" className="w-[160px] py-3.5 pr-4 font-semibold">Two-factor</th>
              <th scope="col" className="w-[110px] py-3.5 pr-5 text-right font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody>
            {members.map((member) => (
              <tr key={member.id} className="border-b border-admin-border last:border-0">
                <td className="max-w-0 truncate py-3.5 pl-5 pr-4 text-[13px] font-semibold text-text">
                  {member.email}
                  {member.isSelf && (
                    <span className="ml-2 rounded-md bg-accent/12 px-2 py-[3px] text-[10px] font-semibold text-accent">
                      You
                    </span>
                  )}
                </td>
                <td className="py-4 pr-4 text-[13px] text-text-muted">{member.createdAt}</td>
                <td className="py-4 pr-4">
                  <span
                    className={`inline-flex rounded-md px-2 py-1 text-[11px] font-semibold ${
                      member.enrolled
                        ? "bg-accent/12 text-admin-positive"
                        : "bg-admin-warning/12 text-admin-warning"
                    }`}
                  >
                    {member.enrolled ? "Enrolled" : "Awaiting first sign-in"}
                  </span>
                </td>
                <td className="py-3.5 pr-5">
                  <div className="flex justify-end">
                    {member.isSelf ? (
                      <span className="text-[12px] text-text-muted">—</span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => startRemove(member)}
                        className="rounded-md border border-admin-danger/40 px-3 py-1.5 text-[12px] font-semibold text-admin-danger transition-colors hover:bg-admin-danger/10"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
