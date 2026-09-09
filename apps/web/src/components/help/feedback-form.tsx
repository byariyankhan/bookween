"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { REVIEW_TURNAROUND } from "@/lib/review-sla";

type FeedbackKind = "feature" | "problem";

const copy = {
  feature: {
    intro: "Have an idea that could make Bookween better? Tell us what you'd like to see and how it would improve your experience.",
    label: "What would you like us to build?",
    placeholder: "Describe the feature, how you would use it, and why it would be useful...",
    note: "The more context you provide, the easier it is for us to understand the idea.",
    submit: "Submit Request",
  },
  problem: {
    intro: "Found something that isn't working as expected? Tell us what happened and where you noticed it. Clear details help us investigate and fix issues faster.",
    label: "What went wrong?",
    placeholder: "Describe the problem, what you were trying to do, and what happened instead...",
    note: "Please don't include passwords, verification codes, or other sensitive information.",
    submit: "Submit Report",
  },
} as const;

export function FeedbackForm({ kind }: { kind: FeedbackKind }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDone, setIsDone] = useState(false);
  const content = copy[kind];

  // Real submission to POST /api/support-tickets. The success screen only
  // ever shows after the server actually accepted the ticket.
  //
  // This form used to render on phones only; desktop got a mailto: link
  // beside it, so a laptop could not file anything through the site.
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedMessage = message.trim();

    if (!trimmedMessage) {
      setError("Please add a few details before submitting.");
      return;
    }
    if (isSubmitting || isDone) return;

    setIsSubmitting(true);
    const response = await fetch("/api/support-tickets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: kind, message: trimmedMessage }),
    });
    setIsSubmitting(false);

    if (response.status === 401) {
      router.push("/login");
      return;
    }
    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      setError(body.error ?? "Couldn't submit — try again.");
      return;
    }

    if (kind === "feature") {
      router.push("/help/request-feature/success");
      return;
    }
    setIsDone(true);
  }

  if (isDone) {
    return (
      <div className="px-4 pt-10 text-center md:px-0">
        <p className="text-base font-semibold text-text">Report submitted</p>
        <p className="mt-2 text-[13px] leading-5 text-text-muted">
          Thanks — our team will look into it and usually replies within {REVIEW_TURNAROUND}.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="px-4 pt-5 md:px-0 md:pt-8">
      <p className="text-[13px] leading-5 text-text-muted">{content.intro}</p>
      <label className="mt-6 block text-[12px] font-semibold text-text-muted" htmlFor={`${kind}-details`}>
        {content.label}
      </label>
      <textarea
        id={`${kind}-details`}
        value={message}
        onChange={(event) => {
          setMessage(event.target.value);
          setError("");
        }}
        placeholder={content.placeholder}
        className="mt-2 h-40 w-full resize-none rounded-card border border-border bg-surface px-4 py-3 text-sm leading-5 text-text placeholder:text-text-muted focus:border-accent"
      />
      <p className="mt-5 text-[12px] leading-[18px] text-text-muted">{content.note}</p>
      {error && <p role="alert" className="mt-3 text-xs text-danger">{error}</p>}
      <button
        type="submit"
        disabled={isSubmitting}
        className="btn-primary mt-5 flex h-12 w-full items-center justify-center rounded-control text-sm font-semibold text-accent-contrast disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isSubmitting ? "Submitting…" : content.submit}
      </button>
    </form>
  );
}
