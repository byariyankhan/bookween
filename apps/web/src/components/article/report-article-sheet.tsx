"use client";

import { useEffect, useId, useState } from "react";
import { FlagIcon } from "@/components/ui/icons";

const reasons = [
  "Spam or misleading",
  "Harassment or hate speech",
  "Inappropriate content",
  "Copyright violation",
  "False information",
  "Other",
] as const;

export function ReportArticleSheet({ onClose }: { onClose: () => void }) {
  const detailsId = useId();
  const [reason, setReason] = useState<(typeof reasons)[number] | null>(null);
  const [details, setDetails] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const canSubmit = reason !== null && details.trim().length > 0;

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSubmit) return;
    setStatus("Report submission is not available yet.");
  }

  return (
    <div className="fixed inset-0 z-[220] md:hidden">
      <button
        type="button"
        aria-label="Close report form"
        onClick={onClose}
        className="absolute inset-0 bg-black/55"
      />
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="report-article-title"
        className="animate-[fade-in-up_200ms_ease-out_both] absolute inset-x-0 bottom-0 rounded-t-[28px] bg-surface px-4 pb-[calc(24px+env(safe-area-inset-bottom))] pt-3 shadow-[0_-12px_32px_rgb(0_0_0/0.35)]"
      >
        <div className="mx-auto h-1 w-10 rounded-pill bg-[#4D5966]/50" aria-hidden="true" />
        <form onSubmit={handleSubmit} className="pt-5">
          <h2 id="report-article-title" className="flex items-center gap-2 text-[17px] font-semibold text-text">
            <FlagIcon className="size-[18px]" aria-hidden="true" />
            Report Article
          </h2>
          <p className="mt-1 text-xs leading-4 text-text-muted">
            Help us understand the issue. We review all reports within 24 hours.
          </p>

          <fieldset className="mt-5 grid grid-cols-2 gap-2">
            <legend className="sr-only">Report reason</legend>
            {reasons.map((option) => {
              const selected = reason === option;
              return (
                <label
                  key={option}
                  className={`flex min-h-[59px] cursor-pointer items-center gap-3 rounded-card border px-3 text-[13px] font-medium leading-4 transition-colors ${
                    selected ? "border-accent bg-accent/[0.07] text-text" : "border-border text-text-muted"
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
            className="mt-2 h-[88px] w-full resize-none rounded-card border border-border bg-input px-3 py-3 text-[13px] text-text outline-none placeholder:text-text-muted focus:border-accent"
            required
          />
          {status && <p role="status" className="mt-2 text-xs text-text-muted">{status}</p>}

          <div className="mt-5 grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex h-11 items-center justify-center rounded-pill border border-border text-sm font-semibold text-text transition-colors hover:bg-surface-hover"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              className="flex h-11 items-center justify-center rounded-pill bg-accent text-sm font-semibold text-accent-contrast transition-opacity disabled:cursor-not-allowed disabled:opacity-45"
            >
              Submit Report
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
