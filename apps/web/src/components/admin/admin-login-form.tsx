"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

// Client half of /admin/login — posts to the dashboard's own auth endpoints
// (setup once, login forever after). Deliberately no Better-Auth client:
// this credential system is fully separate from site accounts.
export function AdminLoginForm({ mode }: { mode: "setup" | "login" }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);
    setError(null);
    try {
      const endpoint = mode === "setup" ? "/api/admin/auth/setup" : "/api/admin/auth/login";
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        setError(typeof body.error === "string" ? body.error : "Something went wrong. Try again.");
        return;
      }
      router.push("/admin/verification");
      router.refresh();
    } catch {
      setError("Something went wrong. Try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">Email</span>
        <input
          type="email"
          required
          autoComplete="username"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="rounded-lg border border-border bg-input px-3 py-2.5 text-sm text-text outline-none transition-colors focus:border-accent"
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
          className="rounded-lg border border-border bg-input px-3 py-2.5 text-sm text-text outline-none transition-colors focus:border-accent"
        />
      </label>
      {mode === "setup" && (
        <p className="text-xs text-text-muted">At least 10 characters. Store it somewhere safe — there is no reset flow yet.</p>
      )}
      {error && <p className="text-sm text-error">{error}</p>}
      <button
        type="submit"
        disabled={isSubmitting}
        className="mt-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-accent-hover disabled:opacity-60"
      >
        {isSubmitting ? "Please wait…" : mode === "setup" ? "Create admin account" : "Sign in"}
      </button>
    </form>
  );
}
