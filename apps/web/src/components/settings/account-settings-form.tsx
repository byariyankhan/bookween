"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Toast, useToast } from "@/components/ui/toast";
import { authClient } from "@/lib/auth-client";

// Real account security settings (replaces the old "Coming soon."
// placeholder): password change and full account deletion, both through
// Better-Auth's own endpoints — the deletion path verifies the password
// server-side and runs the complete app-data cleanup in
// src/server/account-deletion.ts before the auth rows go.
export function AccountSettingsForm() {
  const router = useRouter();
  const { toast, showToast } = useToast();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  const [deletePassword, setDeletePassword] = useState("");
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const canChangePassword =
    currentPassword.length > 0 && newPassword.length >= 8 && newPassword === confirmPassword;

  async function handleChangePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canChangePassword || isChangingPassword) return;
    setIsChangingPassword(true);
    const { error } = await authClient.changePassword({
      currentPassword,
      newPassword,
      // Anyone else holding a stolen session shouldn't survive a password
      // change — that's usually why a person changes it.
      revokeOtherSessions: true,
    });
    setIsChangingPassword(false);
    if (error) {
      showToast(error.message ?? "Couldn't change the password — check your current password.");
      return;
    }
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    showToast("Password changed");
  }

  async function handleDeleteAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (deleteConfirmText !== "DELETE" || deletePassword.length === 0 || isDeleting) return;
    setIsDeleting(true);
    setDeleteError(null);
    const { error } = await authClient.deleteUser({ password: deletePassword });
    setIsDeleting(false);
    if (error) {
      setDeleteError(error.message ?? "Couldn't delete the account — check your password.");
      return;
    }
    router.push("/");
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-6 rounded-card bg-input px-7 py-8">
        <div>
          <h1 className="text-lg font-semibold text-text">Change Password</h1>
          <p className="mt-1 text-[13px] text-text-muted">
            Changing your password signs you out everywhere else.
          </p>
          <div className="mt-4 h-px bg-[#1E2837]" />
        </div>

        <form onSubmit={handleChangePassword} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="current-password" className="text-[13px] text-text-muted">
              Current password
            </label>
            <input
              id="current-password"
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              className="h-[42px] rounded-[8px] border border-[#1E2837] bg-message-input px-3.5 text-sm text-text outline-none focus:border-accent"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="new-password" className="text-[13px] text-text-muted">
              New password (min 8 characters)
            </label>
            <input
              id="new-password"
              type="password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              className="h-[42px] rounded-[8px] border border-[#1E2837] bg-message-input px-3.5 text-sm text-text outline-none focus:border-accent"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="confirm-password" className="text-[13px] text-text-muted">
              Confirm new password
            </label>
            <input
              id="confirm-password"
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              className="h-[42px] rounded-[8px] border border-[#1E2837] bg-message-input px-3.5 text-sm text-text outline-none focus:border-accent"
            />
            {confirmPassword.length > 0 && newPassword !== confirmPassword && (
              <span className="text-xs text-error">Passwords don&apos;t match.</span>
            )}
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={!canChangePassword || isChangingPassword}
              className="rounded-[8px] bg-accent px-5 py-2.5 text-[13px] font-semibold text-text transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isChangingPassword ? "Changing…" : "Change Password"}
            </button>
          </div>
        </form>
      </div>

      <div className="flex flex-col gap-6 rounded-card border border-error/40 bg-input px-7 py-8">
        <div>
          <h1 className="text-lg font-semibold text-error">Delete Account</h1>
          <p className="mt-1 text-[13px] leading-5 text-text-muted">
            Permanently deletes your account and everything in it — articles, comments, messages,
            friendships, bookmarks, and earnings history. This cannot be undone.
          </p>
          <div className="mt-4 h-px bg-[#1E2837]" />
        </div>

        <form onSubmit={handleDeleteAccount} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="delete-password" className="text-[13px] text-text-muted">
              Your password
            </label>
            <input
              id="delete-password"
              type="password"
              autoComplete="current-password"
              value={deletePassword}
              onChange={(event) => setDeletePassword(event.target.value)}
              className="h-[42px] rounded-[8px] border border-[#1E2837] bg-message-input px-3.5 text-sm text-text outline-none focus:border-error"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="delete-confirm" className="text-[13px] text-text-muted">
              Type <span className="font-semibold text-error">DELETE</span> to confirm
            </label>
            <input
              id="delete-confirm"
              value={deleteConfirmText}
              onChange={(event) => setDeleteConfirmText(event.target.value)}
              autoComplete="off"
              className="h-[42px] rounded-[8px] border border-[#1E2837] bg-message-input px-3.5 text-sm text-text outline-none focus:border-error"
            />
          </div>
          {deleteError && <p className="text-xs text-error">{deleteError}</p>}
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={deleteConfirmText !== "DELETE" || deletePassword.length === 0 || isDeleting}
              className="rounded-[8px] bg-error px-5 py-2.5 text-[13px] font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isDeleting ? "Deleting…" : "Delete My Account"}
            </button>
          </div>
        </form>
      </div>

      <Toast message={toast} />
    </div>
  );
}
