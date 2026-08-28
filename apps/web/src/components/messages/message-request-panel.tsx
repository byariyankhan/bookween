"use client";

import type { ConversationSummary } from "@/server/messages";
import type { ChatMessage } from "@/lib/messages";

// 07.03 Message Request Conversation — what a stranger's first contact
// looks like before you have answered it.
//
// The whole message is shown, not a truncated preview: deciding whether
// to let someone keep writing to you is exactly the decision you cannot
// make from half a sentence. Nothing here can be replied to — replying IS
// accepting (server-side too), so the composer only appears afterwards.
//
// 1010:223 draws it inside the 560 floating window — a 512 preview box and
// the two actions side by side at 246 each. So the panel is a 560 column at
// every width rather than stretching across the full page's 1500 thread,
// and it is the ONE request panel both shells render: the navbar window
// used to open a request as an ordinary chat with a composer, which is the
// one control a request must not have.
export function MessageRequestPanel({
  conversation,
  messages,
  busy,
  onAccept,
  onDelete,
}: {
  conversation: ConversationSummary;
  messages: ChatMessage[];
  busy: boolean;
  onAccept: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="flex w-full max-w-[560px] flex-col gap-3.5 px-6 py-7">
      <p className="text-[13px] leading-normal text-text-muted">
        This person is not in your connections.
      </p>

      <div className="rounded-card border border-border bg-card p-3.5">
        {messages.length === 0 ? (
          <p className="text-[13px] leading-5 text-text-muted">No message yet.</p>
        ) : (
          messages.map((message) => (
            <p key={message.id} className="text-[13px] leading-[1.5] text-text">
              {message.text}
            </p>
          ))
        )}
      </div>

      <div className="flex flex-col gap-3.5 md:flex-row md:gap-4">
        <button
          type="button"
          disabled={busy}
          onClick={onAccept}
          className="flex h-12 w-full items-center justify-center rounded-card bg-accent text-sm font-semibold text-accent-contrast transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60 md:flex-1"
        >
          Accept request
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={onDelete}
          className="flex h-12 w-full items-center justify-center rounded-card border border-error bg-error/15 text-sm font-semibold text-error transition-colors hover:bg-error/25 disabled:cursor-not-allowed disabled:opacity-60 md:flex-1"
        >
          Delete request
        </button>
      </div>

      <p className="text-xs leading-5 text-text-muted">
        Accepting lets {conversation.name.split(" ")[0]} continue messaging you. Deleting removes
        the request and the message — they are not told either way.
      </p>
    </div>
  );
}
