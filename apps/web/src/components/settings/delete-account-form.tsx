"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { authClient } from "@/lib/auth-client";

// 11.11 Deactivate or Delete Account (653:184). It lives inside Data &
// Privacy (11.10) rather than as its own settings row — the founder's
// call, and the right one: deleting your account IS the last of the data
// controls, and putting it beside "what we hold about you" is where
// someone looks for it.
//
// There is no deactivate. An account can be deleted, and that is real and
// immediate; a "deactivate" switch would be a second state nothing in the
// app knows how to render — hidden from whom, for how long, and what
// happens to the articles other people have bookmarked. Naming it here is
// better than shipping a toggle that only appears to do something.
export function DeleteAccountForm() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmText, setConfirmText] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDelete(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (confirmText !== "DELETE" || password.length === 0 || isDeleting) return;
    setIsDeleting(true);
    setError(null);
    const { error: deleteError } = await authClient.deleteUser({ password });
    if (deleteError) {
      setIsDeleting(false);
      setError(deleteError.message ?? "Couldn't delete the account — check your password.");
      return;
    }
    router.push("/");
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-error/40 bg-card p-5">
      <div>
        <h2 className="text-base font-semibold text-error">Delete account</h2>
        <p className="mt-1.5 text-[13px] leading-5 text-text-muted">
          Permanently deletes your account and everything in it — articles, comments, messages,
          friendships, bookmarks and earnings history, along with the images you uploaded. This
          cannot be undone.
        </p>
      </div>

      <form onSubmit={handleDelete} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="delete-password" className="text-[13px] text-text-muted">
            Your password
          </label>
          <input
            id="delete-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="h-[42px] rounded-[8px] border border-border bg-message-input px-3.5 text-sm text-text outline-none focus:border-error"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="delete-confirm" className="text-[13px] text-text-muted">
            Type <span className="font-semibold text-error">DELETE</span> to confirm
          </label>
          <input
            id="delete-confirm"
            value={confirmText}
            onChange={(event) => setConfirmText(event.target.value)}
            autoComplete="off"
            className="h-[42px] rounded-[8px] border border-border bg-message-input px-3.5 text-sm text-text outline-none focus:border-error"
          />
        </div>
        {error && <p className="text-xs text-error">{error}</p>}
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={confirmText !== "DELETE" || password.length === 0 || isDeleting}
            className="rounded-[8px] bg-error px-5 py-2.5 text-[13px] font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isDeleting ? "Deleting…" : "Delete my account"}
          </button>
        </div>
      </form>
    </div>
  );
}
