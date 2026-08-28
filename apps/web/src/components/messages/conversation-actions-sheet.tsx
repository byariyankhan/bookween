"use client";

import Link from "next/link";
import { useState } from "react";
import { MobileBottomSheet } from "@/components/ui/mobile-bottom-sheet";
import { ReportArticleSheet } from "@/components/article/report-article-sheet";
import type { ConversationSummary } from "@/server/messages";

// 07.04 Conversation Actions. Every row here does the thing it says:
//
//   Mute notifications   -> POST .../mute, per-participant (0063)
//   View profile         -> the other person's real /id/{code}
//   Search conversation  -> filters the thread already loaded on screen
//   Block user           -> the existing block, which also ends the thread
//   Report conversation  -> a real report, targetType "conversation"
//   Delete conversation  -> the existing delete, for both people
//
// Nothing is drawn here that has no backing. The frame's row set happened
// to be exactly buildable; a row that had not been would have been left
// out rather than shipped inert.
//
// 1010:323 draws it as a 330 popover hanging under the kebab INSIDE the
// floating chat window, not as a centred dialog — so `variant="anchored"`
// is a position, not a second component. It is rendered as a child of the
// window (a fixed element is a containing block, so `absolute` resolves
// against it), and the phone keeps the same bottom sheet either way.
export function ConversationActionsSheet({
  conversation,
  onClose,
  onSearch,
  onDeleted,
  onBlocked,
  onMuteChange,
  variant = "modal",
}: {
  conversation: ConversationSummary;
  onClose: () => void;
  onSearch: () => void;
  onDeleted: () => void;
  onBlocked: () => void;
  onMuteChange: (muted: boolean) => void;
  variant?: "modal" | "anchored";
}) {
  const [busy, setBusy] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const firstName = conversation.name.split(" ")[0];

  async function toggleMute() {
    if (busy) return;
    setBusy(true);
    setError(null);
    const next = !conversation.muted;
    const response = await fetch(`/api/messages/${conversation.id}/mute`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ muted: next }),
    });
    if (response.ok) {
      onMuteChange(next);
    } else {
      setError("Couldn't change that — try again.");
    }
    setBusy(false);
  }

  async function blockUser() {
    if (busy) return;
    if (
      !window.confirm(
        `Block ${firstName}? This deletes the conversation and stops all contact between you.`,
      )
    )
      return;
    setBusy(true);
    const response = await fetch(`/api/users/${conversation.otherUserId}/block`, { method: "POST" });
    if (response.ok) {
      onBlocked();
    } else {
      setError("Couldn't block them — try again.");
      setBusy(false);
    }
  }

  async function deleteConversation() {
    if (busy) return;
    if (!window.confirm("Delete this conversation? It is removed for both people.")) return;
    setBusy(true);
    const response = await fetch(`/api/messages/${conversation.id}`, { method: "DELETE" });
    if (response.ok) {
      onDeleted();
    } else {
      setError("Couldn't delete it — try again.");
      setBusy(false);
    }
  }

  const anchored = variant === "anchored";

  const rowClass =
    "flex h-8 w-full items-center justify-between gap-3 text-left text-[13px] font-medium text-text";
  const valueClass = "shrink-0 text-xs text-text-muted";

  return (
    <>
      <div
        className={`fixed inset-0 z-[220] ${
          anchored
            ? "md:absolute md:inset-auto md:right-7 md:top-[92px] md:z-[120]"
            : "md:flex md:items-center md:justify-center"
        }`}
      >
        <button
          type="button"
          aria-label="Close conversation actions"
          onClick={onClose}
          className={`absolute inset-0 bg-black/55 ${
            anchored ? "md:fixed md:inset-0 md:bg-transparent" : ""
          }`}
        />
        <MobileBottomSheet
          ariaLabelledBy="conversation-actions-title"
          onClose={onClose}
          className={`absolute inset-x-0 bottom-0 rounded-t-[28px] bg-canvas px-6 pb-[calc(24px+env(safe-area-inset-bottom))] pt-3 md:static md:max-w-[calc(100vw-4rem)] md:border md:border-border ${
            anchored
              ? "md:w-[330px] md:rounded-[20px] md:p-5 md:shadow-[0_12px_36px_rgb(0_0_0/0.5)]"
              : "md:w-[420px] md:rounded-[24px] md:p-6"
          }`}
        >
          <h2
            id="conversation-actions-title"
            className="pt-4 text-[18px] font-bold leading-tight text-text md:pt-0"
          >
            Conversation
          </h2>

          <div className="mt-3.5 flex flex-col gap-2 rounded-card border border-border bg-card p-3.5">
            <button type="button" disabled={busy} onClick={() => void toggleMute()} className={rowClass}>
              <span>Mute notifications</span>
              <span className={conversation.muted ? "shrink-0 text-xs text-accent" : valueClass}>
                {conversation.muted ? "On" : "Off"}
              </span>
            </button>

            {conversation.profileHref ? (
              <Link href={conversation.profileHref} className={rowClass}>
                <span>View profile</span>
                <span className="shrink-0 text-xs text-accent">&rsaquo;</span>
              </Link>
            ) : (
              <span className={`${rowClass} opacity-50`}>
                <span>View profile</span>
                <span className={valueClass}>Unavailable</span>
              </span>
            )}

            <button
              type="button"
              onClick={() => {
                onClose();
                onSearch();
              }}
              className={rowClass}
            >
              <span>Search conversation</span>
              <span className="shrink-0 text-xs text-accent">&rsaquo;</span>
            </button>

            <button type="button" disabled={busy} onClick={() => void blockUser()} className={rowClass}>
              <span>Block {firstName}</span>
              <span className="shrink-0 text-xs text-accent">&rsaquo;</span>
            </button>

            <button type="button" onClick={() => setReportOpen(true)} className={rowClass}>
              <span>Report conversation</span>
              <span className="shrink-0 text-xs text-accent">&rsaquo;</span>
            </button>
          </div>

          {error && (
            <p role="alert" className="mt-3 text-xs text-error">
              {error}
            </p>
          )}

          <button
            type="button"
            disabled={busy}
            onClick={() => void deleteConversation()}
            className="mt-3.5 flex h-12 w-full items-center justify-center rounded-card border border-error bg-error/15 text-sm font-semibold text-error transition-colors hover:bg-error/25 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Delete conversation
          </button>
        </MobileBottomSheet>
      </div>

      {reportOpen && (
        <ReportArticleSheet
          targetType="conversation"
          targetId={conversation.id}
          onClose={() => setReportOpen(false)}
        />
      )}
    </>
  );
}
