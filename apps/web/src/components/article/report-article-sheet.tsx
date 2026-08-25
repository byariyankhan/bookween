"use client";

import { useEffect, useId, useState } from "react";
import { MobileBottomSheet } from "@/components/ui/mobile-bottom-sheet";
import { FlagIcon } from "@/components/ui/icons";

const reasons = [
  "Spam or misleading",
  "Harassment or hate speech",
  "Inappropriate content",
  "Copyright violation",
  "False information",
  "Other",
] as const;

export function ReportArticleSheet({
  targetType,
  targetId,
  onClose,
}: {
  targetType: "article" | "comment";
  targetId: string;
  onClose: () => void;
}) {
  const detailsId = useId();
  const [reason, setReason] = useState<(typeof reasons)[number] | null>(null);
  const [details, setDetails] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDone, setIsDone] = useState(false);
  const canSubmit = reason !== null && details.trim().length > 0 && !isSubmitting && !isDone;

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  // Real submission — POST /api/reports validates the reason/target
  // server-side, dedupes open reports per reporter, and rate-limits.
  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSubmit) return;
    setIsSubmitting(true);
    const response = await fetch("/api/reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ targetType, targetId, reason, details }),
    });
    setIsSubmitting(false);
    const body = (await response.json().catch(() => ({}))) as { error?: string };
    if (response.status === 401) {
      setStatus("Log in to report.");
      return;
    }
    if (!response.ok && response.status !== 409) {
      setStatus(body.error ?? "Couldn't submit the report — try again.");
      return;
    }
    // 409 = this person already has an open report on this target — from
    // their point of view that's the same outcome: it's with the team.
    setIsDone(true);
    setStatus("Report submitted — our team will review it.");
  }

  return (
    <div className="fixed inset-0 z-[220] md:flex md:items-center md:justify-center">
      <button
        type="button"
        aria-label="Close report form"
        onClick={onClose}
        className="absolute inset-0 bg-black/55"
      />
      <MobileBottomSheet
        ariaLabelledBy="report-article-title"
        onClose={onClose}
        className="absolute inset-x-0 bottom-0 rounded-t-[28px] bg-surface px-4 pb-[calc(24px+env(safe-area-inset-bottom))] pt-3 shadow-[0_-12px_32px_rgb(0_0_0/0.35)] md:static md:w-[520px] md:max-w-[calc(100vw-4rem)] md:rounded-[24px] md:border md:border-border md:p-8"
      >
        <form onSubmit={handleSubmit} className="pt-5 md:pt-0">
          <h2 id="report-article-title" className="flex items-center gap-2 text-[17px] font-semibold text-text md:gap-3 md:text-[18px] md:font-bold">
            <FlagIcon className="size-[18px] md:size-6 md:text-error" aria-hidden="true" />
            {targetType === "article" ? "Report Article" : "Report Comment"}
          </h2>
          <p className="mt-1 text-xs leading-4 text-text-muted md:mt-4 md:text-sm md:leading-[1.4]">
            Help us understand the issue. We review all reports within 24 hours.
          </p>

          <fieldset className="mt-5 grid grid-cols-2 gap-2">
            <legend className="sr-only">Report reason</legend>
            {reasons.map((option) => {
              const selected = reason === option;
              return (
                <label
                  key={option}
                  // Frame 290:204: desktop radios are plain rows (no
                  // bordered chips) in the same two-column grid.
                  className={`flex min-h-[59px] cursor-pointer items-center gap-3 rounded-card border px-3 text-[13px] font-medium leading-4 transition-colors md:min-h-0 md:border-0 md:px-0 md:py-1.5 md:text-sm ${
                    selected ? "border-accent bg-accent/[0.07] text-text md:bg-transparent md:font-semibold" : "border-border text-text-muted md:font-normal md:text-text"
                  }`}
                >
                  <input
                    type="radio"
                    name="report-reason"
                    value={option}
                    checked={selected}
                    onChange={() => {
                      setReason(option);
                      setStatus(null);
                    }}
                    className="sr-only"
                  />
                  <span
                    className={`flex size-[19px] shrink-0 items-center justify-center rounded-full border-2 ${
                      selected ? "border-accent" : "border-text-muted"
                    }`}
                    aria-hidden="true"
                  >
                    {selected && <span className="size-2 rounded-full bg-accent" />}
                  </span>
                  <span>{option}</span>
                </label>
              );
            })}
          </fieldset>

          <label htmlFor={detailsId} className="mt-5 block text-[11px] font-semibold uppercase tracking-[0.04em] text-text-muted">
            Additional details (required)
          </label>
          <textarea
            id={detailsId}
            value={details}
            onChange={(event) => {
              setDetails(event.target.value);
              setStatus(null);
            }}
            placeholder="Describe the issue in detail..."
            className="mt-2 h-[88px] w-full resize-none rounded-card border border-border bg-input px-3 py-3 text-[13px] text-text outline-none placeholder:text-text-muted focus:border-accent md:h-[120px] md:rounded-[12px] md:bg-canvas md:p-4 md:text-sm"
            required
          />
          {status && <p role="status" className="mt-2 text-xs text-text-muted">{status}</p>}

          <div className="mt-5 grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex h-11 items-center justify-center rounded-pill border border-border text-sm font-semibold text-text transition-colors hover:bg-surface-hover"
            >
              {isDone ? "Close" : "Cancel"}
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              className="flex h-11 items-center justify-center rounded-pill bg-accent text-sm font-semibold text-accent-contrast transition-opacity disabled:cursor-not-allowed disabled:opacity-45"
            >
              {isSubmitting ? "Submitting…" : isDone ? "Submitted" : "Submit Report"}
            </button>
          </div>
        </form>
      </MobileBottomSheet>
    </div>
  );
}
