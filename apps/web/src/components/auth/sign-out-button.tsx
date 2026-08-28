"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

// Standalone sign-out, for pages that render outside the navbar (the
// suspended screen) — same real `authClient.signOut()` the profile menu
// uses.
export function SignOutButton() {
  const router = useRouter();
  const [isSigningOut, setIsSigningOut] = useState(false);

  return (
    <button
      type="button"
      disabled={isSigningOut}
      onClick={async () => {
        setIsSigningOut(true);
        await authClient.signOut();
        router.push("/login");
        router.refresh();
      }}
      className="h-11 w-full rounded-control border border-border text-sm font-semibold text-text transition-colors hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-60"
    >
      {isSigningOut ? "Signing out…" : "Log out"}
    </button>
  );
}
