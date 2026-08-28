"use client";

import { FormEvent, useState } from "react";

// 07.02's input bar. The frame draws a rounded field and a circular send
// button — and nothing else. The old bar carried a paperclip that opened
// nothing: there is no attachment upload for messages, so a button that
// looks like one is a promise the app cannot keep.
export function MessageComposer({
  onSend,
  disabled = false,
  placeholder = "Type a message...",
  // The bar's own chrome. The full-page screen sits on the safe area at the
  // bottom of a phone; the navbar popup is a floating window that has no
  // safe area to clear. The field and the send button stay identical.
  className = "bg-chrome px-3 pb-[calc(10px+env(safe-area-inset-bottom))] pt-2 shadow-[0_-1px_4px_rgb(0_0_0/0.2)]",
  // 1007:2 draws the same two controls far larger than a phone does — a
  // 46-tall field and a 46 send button. They are props rather than a second
  // composer: the bar, the trim rule and the empty-disable are one thing.
  fieldClassName = "",
  sendClassName = "",
}: {
  onSend: (text: string) => void | Promise<void>;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
  fieldClassName?: string;
  sendClassName?: string;
}) {
  const [draft, setDraft] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    const text = draft.trim();
    if (!text || disabled) return;
    setDraft("");
    await onSend(text);
  }

  return (
    <form
      onSubmit={submit}
      className={`flex shrink-0 items-center gap-2 ${className}`}
    >
      <input
        value={draft}
        disabled={disabled}
        onChange={(event) => setDraft(event.target.value)}
        placeholder={placeholder}
        aria-label="Message"
        className={`h-[37px] min-w-0 flex-1 rounded-full bg-message-input px-4 text-sm text-text outline-none placeholder:text-text-muted disabled:opacity-60 ${fieldClassName}`}
      />
      <button
        type="submit"
        aria-label="Send message"
        disabled={disabled || !draft.trim()}
        className={`flex size-8 shrink-0 items-center justify-center rounded-full bg-accent text-accent-contrast transition-opacity disabled:opacity-40 ${sendClassName}`}
      >
        <svg viewBox="0 0 20 20" className="size-4" aria-hidden="true" fill="none">
          <path
            d="M3 10 17 3l-4 14-3-6-7-1Z"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
        </svg>
      </button>
    </form>
  );
}
