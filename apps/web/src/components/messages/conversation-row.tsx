"use client";

import type { ReactNode } from "react";
import { WriterBadge } from "@/components/verification/writer-badge";
import type { ConversationSummary } from "@/server/messages";

// 07.01's list row: avatar with a real presence dot, name · time, one line
// of preview, unread dot. ONE row, used by the /messages page and by the
// navbar's messages popup, so the two can never disagree about what a
// conversation looks like or which of them you spoke in last.
//
// ONE size, everywhere. 1010:2 drew the navbar dropdown's row at 132 tall
// with a 68px avatar, and it was built that way — but a 132px row inside a
// dropdown means two conversations fill the panel, which is what made the
// popup read as a page rather than a menu (founder, 2026-08-29). The
// dropdown now uses the sidebar's own 78/44 measure; the `popup` name is
// kept only so the two call sites stay readable.
type RowSize = "list" | "popup";

const AVATAR = {
  36: { box: "size-9 text-[13px]", dot: "size-2.5" },
  44: { box: "size-11 text-base", dot: "size-3" },
  popup: { box: "size-11 text-base", dot: "size-3" },
} as const;

export function ConversationAvatar({
  conversation,
  size = 44,
  className = "",
}: {
  conversation: Pick<ConversationSummary, "initials" | "color" | "image" | "online">;
  size?: 36 | 44 | "popup";
  className?: string;
}) {
  const spec = AVATAR[size];
  return (
    <span className={`relative inline-flex w-fit shrink-0 ${className}`}>
      <span
        className={`inline-flex items-center justify-center overflow-hidden rounded-full font-semibold text-text ${spec.box}`}
        style={{ backgroundColor: conversation.color }}
      >
        {conversation.image ? (
          // eslint-disable-next-line @next/next/no-img-element -- external avatar URL
          <img src={conversation.image} alt="" className="size-full object-cover" />
        ) : (
          conversation.initials
        )}
      </span>
      {conversation.online && (
        <span
          className={`absolute bottom-0 right-0 rounded-full border-2 border-canvas bg-online ${spec.dot}`}
        />
      )}
    </span>
  );
}

const ROW = {
  // 1007:2 — the full page's 420 sidebar.
  list: "h-[72px] gap-3 px-4 md:h-[78px] md:gap-3.5 md:px-6",
  // The navbar dropdown, at the same measure as the sidebar above it.
  popup: "h-[72px] gap-3 px-4 md:h-[78px] md:gap-3.5 md:px-4",
} as const;

const NAME = {
  list: "text-[15px] md:text-[15px]",
  popup: "text-[15px]",
} as const;

const PREVIEW = {
  list: "text-[13px]",
  popup: "text-[13px]",
} as const;

/**
 * What this row should print as its preview, or null when it is encrypted
 * and unreadable here.
 *
 * An encrypted preview never comes from the server — it cannot, which is
 * the point — so it arrives already decrypted from the list
 * (use-preview-decryption.ts) or not at all.
 */
function previewFor(
  conversation: { preview: string; previewEncrypted: boolean },
  decrypted: string | undefined,
): string | null {
  if (!conversation.previewEncrypted) return conversation.preview;
  return decrypted ?? null;
}

export function ConversationRow({
  conversation,
  onOpen,
  trailing,
  size = "list",
  // The sidebar marks the thread the panel beside it is showing.
  active = false,
  // The decrypted last message, when this row's preview is encrypted and
  // the list managed to read it (use-preview-decryption.ts).
  decryptedPreview,
}: {
  conversation: ConversationSummary;
  onOpen: () => void;
  trailing?: ReactNode;
  size?: RowSize;
  active?: boolean;
  decryptedPreview?: string;
}) {
  const previewText = previewFor(conversation, decryptedPreview);
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-current={active ? "true" : undefined}
      className={`relative flex w-full items-center border-b border-border text-left transition-colors hover:bg-white/[0.03] focus-visible:ring-2 focus-visible:ring-accent ${ROW[size]} ${
        active ? "bg-white/[0.05]" : ""
      }`}
    >
      {active && (
        <span aria-hidden="true" className="absolute inset-y-0 left-0 w-[3px] bg-accent" />
      )}
      <ConversationAvatar conversation={conversation} size={size === "popup" ? "popup" : 44} />
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline gap-1">
          <span
            className={`truncate text-text ${NAME[size]} ${conversation.unread ? "font-bold" : "font-medium"}`}
          >
            {conversation.name}
          </span>
          <WriterBadge slug={conversation.badgeSlug} className="size-3.5 shrink-0" />
          <span
            className={`shrink-0 text-xs ${conversation.unread ? "text-accent" : "text-text-muted"}`}
          >
            &middot; {conversation.time}
          </span>
        </span>
        <span
          className={`mt-1 block truncate ${PREVIEW[size]} ${conversation.unread ? "text-body" : "text-text-muted"}`}
        >
          {/* "You:" comes from who actually sent the last message, not
              from whether the thread is read. The old rule printed "You:"
              over the other person's words the moment you opened them. */}
          {previewText === null ? (
            // Encrypted, and this device could not read it — no key yet, or
            // a key it no longer has. Says so rather than showing base64 or
            // an empty row that reads as a bug.
            <span className="italic">Encrypted message</span>
          ) : conversation.lastMessageFromMe ? (
            `You: ${previewText}`
          ) : (
            previewText
          )}
        </span>
      </span>
      {trailing}
      {conversation.unread && <span className="size-2 shrink-0 rounded-full bg-accent" />}
    </button>
  );
}
