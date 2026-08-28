"use client";

import { useEffect, useRef } from "react";
import { formatMessageDay, formatMessageTime, type ChatMessage } from "@/lib/messages";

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
}: {
  messages: ChatMessage[];
  emptyMessage: string;
  className?: string;
  bubbleClassName?: string;
}) {
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages]);

  return (
    <div className={`min-h-0 flex-1 overflow-y-auto px-3 py-3 ${className}`}>
      <div className="flex min-h-full flex-col justify-end gap-2">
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
                  className={`max-w-[75%] rounded-[16px] px-3.5 py-2.5 text-sm leading-[1.45] ${bubbleClassName} ${
                    message.from === "me"
                      ? // 1007:2 fills the sent bubble with the brand accent
                        // rather than a wash of it. One bubble, so the popup
                        // and the page cannot end up two different products.
                        "rounded-br bg-accent text-accent-contrast"
                      : "rounded-bl bg-surface text-body"
                  }`}
                >
                  {message.text}
                </p>
                <span className="text-[10px] text-text-muted">
                  {formatMessageTime(message.createdAt)}
                </span>
              </div>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>
    </div>
  );
}
