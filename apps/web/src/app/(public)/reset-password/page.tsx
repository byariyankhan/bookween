import { redirect } from "next/navigation";

// Kept as a redirect, not deleted. Reset LINKS were emailed until
// 2026-08-27, and the last of them stay valid in inboxes for an hour after
// that; a 404 would be a dead end for anyone who clicks one. The token in
// the URL is ignored — codes replaced links entirely — so this sends them to
// the flow that can actually help, where a fresh code is one tap away.
//
// Safe to delete once no such link can still exist.
export default function ResetPasswordPage() {
  redirect("/forgot-password");
}
