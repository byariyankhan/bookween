"use client";

import type { ReactNode } from "react";
import { WriterBadge } from "@/components/verification/writer-badge";
import type { ConversationSummary } from "@/server/messages";

// 07.01's list row: avatar with a real presence dot, name · time, one line
// of preview, unread dot. ONE row, used by the /messages page and by the
// navbar's messages popup, so the two can never disagree about what a
// conversation looks like or which of them you spoke in last.
//
// The two shells want different measures at desktop and the frames say so:
// 1007:2's sidebar row is 78 tall with a 44 avatar, 1010:2's dropdown row
// is 132 with a 68. That is one row in two sizes, so it is a prop and a
// class set — not a second row.
type RowSize = "list" | "popup";

const AVATAR = {
  36: { box: "size-9 text-[13px]", dot: "size-2.5" },
  44: { box: "size-11 text-base", dot: "size-3" },
  popup: { box: "size-11 text-base md:size-[68px] md:text-2xl", dot: "size-3 md:size-4" },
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
  // 1010:2 — the navbar dropdown, which the frame draws far roomier.
  popup: "h-[72px] gap-3 px-4 md:h-[132px] md:gap-4 md:px-8",
} as const;

const NAME = {
  list: "text-[15px] md:text-[15px]",
  popup: "text-[15px] md:text-[19px]",
} as const;

const PREVIEW = {
  list: "text-[13px]",
  popup: "text-[13px] md:text-[15px]",
} as const;

export function ConversationRow({
  conversation,
  onOpen,
  trailing,
  size = "list",
  // The sidebar marks the thread the panel beside it is showing.
  active = false,
}: {
  conversation: ConversationSummary;
  onOpen: () => void;
  trailing?: ReactNode;
  size?: RowSize;
  active?: boolean;
}) {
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
          {conversation.lastMessageFromMe ? `You: ${conversation.preview}` : conversation.preview}
        </span>
      </span>
      {trailing}
      {conversation.unread && <span className="size-2 shrink-0 rounded-full bg-accent" />}
    </button>
  );
}
