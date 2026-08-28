"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useMountedSession } from "@/lib/use-mounted-session";

// The one client-side Write gate, shared by every Write entry point
// (desktop navbar button + mobile bottom-nav tab). Four answers, in the
// order the account's own state decides them: a signed-out visitor goes to
// /login, a verified writer goes to /write, someone whose application is
// still pending goes to the pending screen, and everyone else gets the
// apply-for-verification sheet.
// Checked on tap, not on mount — these controls render on every page.
//
// The signed-out branch is a fix: pressing Write while logged out used to
// show "Publishing on Bookween is earned. Apply Now" and send the visitor
// into the verification form — asking someone with no account at all to
// apply to have that account verified. It goes straight to /login instead:
// a visitor with no account has nothing to decide here, and reading a page
// about why publishing is earned is not what they asked for by pressing
// Write. They meet that page after they have an account, which is the only
// point at which it is actionable.
//
// The pending branch is a fix, not a nicety: the gate used to ask only
// whether the account was verified, so an applicant who had already
// applied was shown "Publishing on Bookween is earned. Apply Now" every
// time they pressed Write — inviting them into a form that immediately
// redirects them back out (the form itself already sends a pending
// applicant to /verify-author/pending), and reading as though their
// application had never been received.
//
// This is presentation only: /write, /write/[id], the draft API, and the
// publish API all re-check `profile.verifiedCategory` server-side
// regardless of what the UI shows.
export function useWriteGate() {
  const router = useRouter();
  const { data: session, isPending } = useMountedSession();
  const [isVerifyOpen, setIsVerifyOpen] = useState(false);
  const [isChecking, setIsChecking] = useState(false);

  async function openWrite() {
    if (isChecking) return;
    // No session — the verification endpoint would only answer 401, and
    // there is nothing to gate yet. Ask nothing, go get an account.
    if (!isPending && !session) {
      router.push("/login");
      return;
    }
    setIsChecking(true);
    try {
      // Verification, not monetization, is what decides this. The gate used
      // to ask /api/monetization/status, which coupled the Write button to
      // the Partner Program; when that endpoint was removed with the old
      // monetization model, a 404 here would have sent verified writers to
      // the apply sheet instead of the editor.
      //
      // One request answers both questions: this endpoint returns the
      // caller's own latest application AND their `verifiedCategory` —
      // the same column the server re-checks — so the two answers can
      // never disagree the way two separate fetches could.
      const response = await fetch("/api/verification/applications/me");
      if (response.ok) {
        const data = (await response.json()) as {
          application: { status: "pending" | "approved" | "rejected" } | null;
          verifiedCategory: string | null;
        };
        if (data.verifiedCategory) {
          router.push("/write");
          return;
        }
        if (data.application?.status === "pending") {
          router.push("/verify-author/pending");
          return;
        }
        // A rejected applicant falls through to the sheet on purpose:
        // reapplying is allowed immediately, and the sheet is the way in.
      }
    } catch {
      // Network hiccup — fall through to the gate sheet rather than a
      // dead button.
    } finally {
      setIsChecking(false);
    }
    setIsVerifyOpen(true);
  }

  return {
    openWrite,
    isVerifyOpen,
    closeVerify: () => setIsVerifyOpen(false),
  };
}
