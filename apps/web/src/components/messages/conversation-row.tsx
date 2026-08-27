"use client";

import type { ReactNode } from "react";
import { WriterBadge } from "@/components/verification/writer-badge";
import type { ConversationSummary } from "@/server/messages";

// 07.01's list row: 44px avatar with a real presence dot, name · time,
// one line of preview, unread dot. ONE row, used by the /messages page
// and by the navbar's messages popup, so the two can never disagree about
// what a conversation looks like or which of them you spoke in last.
export function ConversationAvatar({
  conversation,
  size = 44,
}: {
  conversation: Pick<ConversationSummary, "initials" | "color" | "image" | "online">;
  size?: 36 | 44;
}) {
  const dot = size === 44 ? "size-3" : "size-2.5";
  return (
    <span className="relative inline-flex shrink-0">
      <span
        className="inline-flex items-center justify-center overflow-hidden rounded-full font-semibold text-text"
        style={{ backgroundColor: conversation.color, width: size, height: size, fontSize: size / 2.75 }}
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
          className={`absolute bottom-0 right-0 rounded-full border-2 border-canvas bg-online ${dot}`}
        />
      )}
    </span>
  );
}

export function ConversationRow({
  conversation,
  onOpen,
  trailing,
}: {
  conversation: ConversationSummary;
  onOpen: () => void;
  trailing?: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex h-[72px] w-full items-center gap-3 border-b border-border px-4 text-left transition-colors hover:bg-white/[0.03] focus-visible:ring-2 focus-visible:ring-accent"
    >
      <ConversationAvatar conversation={conversation} />
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline gap-1">
          <span
            className={`truncate text-[15px] text-text ${conversation.unread ? "font-bold" : "font-medium"}`}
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
          className={`mt-1 block truncate text-[13px] ${conversation.unread ? "text-body" : "text-text-muted"}`}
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
