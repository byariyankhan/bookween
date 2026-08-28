"use client";

import { useEffect, useId, useState } from "react";
import { MobileBottomSheet } from "@/components/ui/mobile-bottom-sheet";
import { FlagIcon } from "@/components/ui/icons";
// The reasons list is imported, not copied. lib/report-reasons.ts calls
// itself the single source of truth and this file had its own identical
// literal beside it — two lists that only agreed because nobody had
// edited either one yet.
import { REPORT_REASONS, type ReportReason, type ReportTargetType } from "@/lib/report-reasons";
import { REVIEW_TURNAROUND } from "@/lib/review-sla";

export function ReportArticleSheet({
  targetType,
  targetId,
  onClose,
}: {
  targetType: ReportTargetType;
  targetId: string;
  onClose: () => void;
}) {
  const detailsId = useId();
  const [reason, setReason] = useState<ReportReason | null>(null);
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
        className="absolute inset-x-0 bottom-0 rounded-t-[24px] bg-card px-4 pb-[calc(24px+env(safe-area-inset-bottom))] pt-3 shadow-[0_-12px_32px_rgb(0_0_0/0.35)] md:static md:w-[620px] md:max-w-[calc(100vw-4rem)] md:rounded-[24px] md:border md:border-border md:p-8"
      >
        <form onSubmit={handleSubmit} className="pt-5 md:pt-0">
          <h2
            id="report-article-title"
            className="flex items-center gap-2 text-[18px] font-bold text-text md:text-[26px]"
          >
            {/* The phone frame leads with the red flag; 963:104 drops it and
                lets the title carry the weight instead. */}
            <FlagIcon className="size-[18px] text-error md:hidden" aria-hidden="true" />
            {targetType === "article"
              ? "Report Article"
              : targetType === "conversation"
                ? "Report Conversation"
                : "Report Comment"}
          </h2>
          {/* The frame (253:245) promises "within 24 hours" — a stronger,
              different commitment nobody has confirmed. What the founder
              did confirm is his team's real turnaround, so this states
              that instead of the frame's number. One string, in
              lib/review-sla.ts. */}
          <p className="mt-1.5 text-[13px] leading-[1.4] text-text-muted md:mt-2 md:text-[15px] md:leading-normal">
            Help us understand the issue. Reports go to the Bookween team, who usually reply within{" "}
            {REVIEW_TURNAROUND}.
          </p>

          <fieldset className="mt-5 grid grid-cols-2 gap-2 md:mt-6 md:grid-cols-1">
            <legend className="sr-only">Report reason</legend>
            {REPORT_REASONS.map((option) => {
              const selected = reason === option;
              return (
                <label
                  key={option}
                  // 05.03 (253:248) draws the bordered option; a selected
                  // one fills and goes semibold. This used to drop its
                  // border above md, so the same control read as a chip on
                  // a phone and a bare row on a laptop.
                  className={`flex min-h-[52px] cursor-pointer items-center gap-3 rounded-control border px-4 py-3 text-sm leading-4 transition-colors md:min-h-[46px] md:py-0 ${
                    selected
                      ? "border-surface-hover bg-card/60 font-semibold text-text"
                      : "border-border font-medium text-text-muted hover:border-surface-hover"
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
                    className={`flex size-[19px] shrink-0 items-center justify-center rounded-full border-2 md:size-4 ${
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

          <label htmlFor={detailsId} className="mt-5 block text-[11px] font-semibold uppercase tracking-[0.04em] text-text-muted md:mt-6 md:text-[13px] md:normal-case md:tracking-normal">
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
            className="mt-2 h-[90px] w-full resize-none rounded-control border border-border bg-canvas p-3 text-[13px] leading-[18px] text-text outline-none placeholder:text-text-muted focus:border-accent md:h-[82px] md:p-3.5 md:text-sm"
            required
          />
          {status && <p role="status" className="mt-2 text-xs text-text-muted">{status}</p>}

          <div className="mt-5 grid grid-cols-2 gap-3 md:mt-6">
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
