"use client";

import { FormEvent, useState } from "react";
import { ChangeEmailForm } from "@/components/settings/change-email-form";
import { Toast, useToast } from "@/components/ui/toast";
import { authClient } from "@/lib/auth-client";

// /settings/account — 11.03 Change Email, 11.04 Verify New Email Code and
// 11.05 Change Password.
//
// Deleting the account used to be a third block here. It moved to Data &
// Privacy (11.10), which is where the founder put 11.11 and where someone
// looks for it: deleting is the last of the data controls, not an account
// setting beside your password.
export function AccountSettingsForm() {
  const { toast, showToast } = useToast();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  const canChangePassword =
    currentPassword.length > 0 &&
    newPassword.length >= 8 &&
    newPassword === confirmPassword;

  async function handleChangePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canChangePassword || isChangingPassword) return;
    setIsChangingPassword(true);
    const { error } = await authClient.changePassword({
      currentPassword,
      newPassword,
      // Anyone else holding a stolen session shouldn't survive a password
      // change.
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
    showToast("Password changed. You're signed out everywhere else.");
  }

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-5">
        <h2 className="text-base font-semibold text-text">Change email</h2>
        <ChangeEmailForm />
      </section>

      <section className="flex flex-col gap-5 border-t border-border pt-8">
        <div>
          <h2 className="text-base font-semibold text-text">Change password</h2>
          <p className="mt-1.5 text-[13px] text-text-muted">
            Changing your password signs you out everywhere else.
          </p>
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
              className="h-[42px] rounded-[8px] border border-border bg-message-input px-3.5 text-sm text-text outline-none focus:border-accent"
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
              className="h-[42px] rounded-[8px] border border-border bg-message-input px-3.5 text-sm text-text outline-none focus:border-accent"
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
              className="h-[42px] rounded-[8px] border border-border bg-message-input px-3.5 text-sm text-text outline-none focus:border-accent"
            />
            {confirmPassword.length > 0 && newPassword !== confirmPassword && (
              <span className="text-xs text-error">Passwords don&apos;t match.</span>
            )}
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={!canChangePassword || isChangingPassword}
              className="rounded-[8px] bg-accent px-5 py-2.5 text-[13px] font-semibold text-accent-contrast transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isChangingPassword ? "Changing…" : "Change password"}
            </button>
          </div>
        </form>
      </section>

      <Toast message={toast} />
    </div>
  );
}
