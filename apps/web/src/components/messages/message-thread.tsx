"use client";

import { useLayoutEffect, useRef } from "react";
import {
  formatMessageDay,
  formatMessageTime,
  lastSeenMessageId,
  sentBeforeThisDeviceWasAuthorized,
  type ChatMessage,
} from "@/lib/messages";

// 07.02's message list: sent bubbles right, received left, a real time
// under each one, and a day divider whenever the date changes.
//
// The time is the message's own createdAt. Until now every bubble in the
// app printed a hardcoded "10:32 AM" — the column was selected to order
// by and never returned, so there was nothing else to print.
export function MessageThread({
  messages,
  emptyMessage,
  className = "",
  // 1007:2 draws a 520-wide bubble in its 1500 panel; the floating window
  // and the phone have nothing like that measure, so the cap travels with
  // the shell rather than living in the bubble.
  bubbleClassName = "",
  // Older history exists beyond the first loaded message; "Load earlier"
  // asks for the page before it (use-conversation-thread.ts).
  hasEarlier = false,
  loadingEarlier = false,
  onLoadEarlier,
  // The other person is composing right now — live only, never stored.
  otherTyping = false,
  // How far the other person has read. "Seen" is shown under the newest
  // message of mine that this covers, and only that one: a tick under every
  // bubble is noise, and the last one carries the same information.
  otherLastReadAt = null,
  // Whether this conversation is end-to-end encrypted right now, and why
  // not when it is not. Drawn as one honest line above the thread rather
  // than a padlock, which tells a reader nothing about which of their
  // messages it covers.
  encryptionStatus,
}: {
  messages: ChatMessage[];
  emptyMessage: string;
  className?: string;
  bubbleClassName?: string;
  hasEarlier?: boolean;
  loadingEarlier?: boolean;
  onLoadEarlier?: () => void;
  otherTyping?: boolean;
  otherLastReadAt?: string | null;
  encryptionStatus?: "loading" | "ready" | "waiting" | "off";
}) {
  // A message this device was never given an envelope for: it was sealed before
  // this device was authorized. Distinct from one that failed to decrypt — that
  // is a device that lost its own key, and it deserves different words.
  const hasPreAuthorizationMessages = messages.some(sentBeforeThisDeviceWasAuthorized);

  const scrollRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  // Set when "Load earlier" is clicked: the scroll height before the older
  // page arrives, so the view can be held in place once it has.
  const restoreRef = useRef<number | null>(null);
  const lastIdRef = useRef<string | null>(null);

  useLayoutEffect(() => {
    const container = scrollRef.current;
    const lastId = messages.length > 0 ? messages[messages.length - 1].id : null;
    if (restoreRef.current !== null && container) {
      // Older messages were prepended: keep what the reader was looking at
      // exactly where it was, instead of jumping to the bottom.
      container.scrollTop += container.scrollHeight - restoreRef.current;
      restoreRef.current = null;
    } else if (lastId !== lastIdRef.current) {
      endRef.current?.scrollIntoView({ block: "end" });
    }
    lastIdRef.current = lastId;
  }, [messages]);

  const lastSeenMineId = lastSeenMessageId(messages, otherLastReadAt);

  function handleLoadEarlier() {
    if (!onLoadEarlier || loadingEarlier) return;
    restoreRef.current = scrollRef.current?.scrollHeight ?? null;
    onLoadEarlier();
  }

  return (
    <div ref={scrollRef} className={`min-h-0 flex-1 overflow-y-auto px-3 py-3 ${className}`}>
      <div className="flex min-h-full flex-col justify-end gap-2">
        {encryptionStatus && encryptionStatus !== "loading" && (
          <p className="pb-1 text-center text-[11px] leading-4 text-text-muted">
            {encryptionStatus === "ready" &&
              "End-to-end encrypted. Only you and the other person can read these messages — Bookween cannot."}
            {encryptionStatus === "waiting" &&
              "Not encrypted yet: the other person hasn't opened Bookween since encryption was turned on."}
            {encryptionStatus === "off" &&
              "Not encrypted on this device — messages are stored so Bookween can read them."}
          </p>
        )}
        {hasEarlier && onLoadEarlier && (
          <div className="pb-2 text-center">
            <button
              type="button"
              onClick={handleLoadEarlier}
              disabled={loadingEarlier}
              className="rounded-pill bg-surface px-3 py-1.5 text-[12px] font-medium text-text-secondary transition-colors hover:bg-surface-hover hover:text-text disabled:opacity-60"
            >
              {loadingEarlier ? "Loading…" : "Load earlier messages"}
            </button>
          </div>
        )}
        {/* Bookween's forward-only device rule, stated where the reader meets
            it. Shown when this conversation holds messages sealed before this
            device was authorized — which is known from the rows themselves
            (an envelope this device was never given), not from a decryption
            that failed, so it never appears for a browser that merely cleared
            its site data.

            Deliberately NOT styled as an error: no red, no warning glyph, no
            retry. It is a description of a protection the reader has, and the
            founder's words are used verbatim. */}
        {hasPreAuthorizationMessages && (
          <div className="mx-auto my-3 max-w-[85%] rounded-card border border-border bg-surface px-4 py-3">
            <p className="text-[13px] font-medium text-text">
              Bookween is built to protect your privacy.
            </p>
            <p className="mt-1.5 text-[12px] leading-[1.5] text-text-secondary">
              For security, this device can only access messages sent after it was authorized.
              Earlier messages remain unavailable on this device.
            </p>
          </div>
        )}
        {messages.length === 0 && (
          <p className="py-8 text-center text-[13px] text-text-muted">{emptyMessage}</p>
        )}
        {messages.map((message, index) => {
          const previous = index > 0 ? messages[index - 1] : null;
          const showDay =
            !previous ||
            new Date(previous.createdAt).toDateString() !==
              new Date(message.createdAt).toDateString();
          return (
            <div key={message.id}>
              {showDay && (
                <p className="py-3 text-center text-[11px] font-medium text-text-muted">
                  {formatMessageDay(message.createdAt)}
                </p>
              )}
              <div
                className={`flex flex-col gap-0.5 ${message.from === "me" ? "items-end" : "items-start"}`}
              >
                <p
                  className={`max-w-[75%] rounded-card px-3.5 py-2.5 text-sm leading-[1.45] ${bubbleClassName} ${
                    message.from === "me"
                      ? // 1007:2 fills the sent bubble with the brand accent
                        // rather than a wash of it. One bubble, so the popup
                        // and the page cannot end up two different products.
                        "rounded-br bg-accent text-accent-contrast"
                      : "rounded-bl bg-surface text-body"
                  }`}
                >
                  {message.encrypted ? (
                    // Two different things, and they deserve different words.
                    //
                    // No envelope for this device means the message was sealed
                    // before this device was authorized — Bookween's forward-only
                    // rule doing its job, explained in the notice above.
                    //
                    // An envelope that would not open means this browser no
                    // longer holds the key it was sealed to, which is what
                    // clearing site data does. Say that plainly rather than
                    // printing base64 at the reader.
                    <span className="italic text-text-muted">
                      {sentBeforeThisDeviceWasAuthorized(message)
                        ? "Sent before this device was authorized"
                        : "This message can\u2019t be opened on this device"}
                    </span>
                  ) : (
                    message.text
                  )}
                </p>
                <span className="text-[10px] text-text-muted">
                  {formatMessageTime(message.createdAt)}
                  {message.id === lastSeenMineId && " · Seen"}
                </span>
              </div>
            </div>
          );
        })}
        {otherTyping && (
          <div className="flex items-start">
            <span
              className={`flex items-center gap-1 rounded-card rounded-bl bg-surface px-3.5 py-3 ${bubbleClassName}`}
              // Announced once, politely: a screen reader should hear that
              // the other person started typing, not every animation frame.
              role="status"
              aria-label="Typing"
            >
              {[0, 1, 2].map((dot) => (
                <span
                  key={dot}
                  className="size-1.5 animate-pulse rounded-full bg-text-muted"
                  style={{ animationDelay: `${dot * 150}ms` }}
                />
              ))}
            </span>
          </div>
        )}
        <div ref={endRef} />
      </div>
    </div>
  );
}
