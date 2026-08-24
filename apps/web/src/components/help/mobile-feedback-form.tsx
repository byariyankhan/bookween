"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";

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

export function MobileFeedbackForm({ kind }: { kind: FeedbackKind }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const content = copy[kind];

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedMessage = message.trim();

    if (!trimmedMessage) {
      setError("Please add a few details before submitting.");
      return;
    }

    if (kind === "feature") {
      router.push("/help/request-feature/success");
      return;
    }

    const subject = encodeURIComponent("Bookween problem report");
    const body = encodeURIComponent(trimmedMessage);
    window.location.assign(`mailto:support@bookween.com?subject=${subject}&body=${body}`);
  }

  return (
    <form onSubmit={handleSubmit} className="px-5 pt-5">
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
      <button type="submit" className="btn-primary mt-5 flex h-12 w-full items-center justify-center rounded-pill text-sm font-semibold text-accent-contrast">
        {content.submit}
      </button>
    </form>
  );
}
