"use client";

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeftIcon, ArrowUpIcon, ChevronDownIcon } from "@/components/ui/icons";
import { Toast, useToast } from "@/components/ui/toast";
import { REVIEW_TIME_LINE } from "@/lib/review-sla";
import { MAX_VERIFICATION_DOCUMENT_BYTES, MAX_VERIFICATION_DOCUMENT_LABEL } from "@/lib/uploads";

type MyApplication = {
  application: { status: "pending" | "approved" | "rejected" } | null;
  verifiedCategory: string | null;
};

type CategoryOption = { slug: string; name: string; criteria: string };

// 10.02 Verification Application (261:14). Category, supporting documents
// and the applicant's own note. Documents go to a SEPARATE private R2
// bucket (server/verification-storage.ts) — never the public media one —
// and only a staff session can read one back.
export function VerifyAuthorApplication() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const { toast, showToast } = useToast();
  // The 14 launch categories are DB rows now (staff-editable, closable);
  // this fetches whichever are currently open for applications.
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [category, setCategory] = useState<string>("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [documentId, setDocumentId] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [notes, setNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  // Already-verified or already-pending accounts shouldn't see this form at
  // all — redirect to the real status screen instead of letting them submit
  // into a guaranteed 409. `null` = still checking (avoids flashing the
  // form before the redirect fires).
  const [canApply, setCanApply] = useState<boolean | null>(null);

  useEffect(() => {
    fetch("/api/verification/applications/me")
      .then((response) => (response.ok ? (response.json() as Promise<MyApplication>) : null))
      .then((data) => {
        if (!data) {
          setCanApply(true);
          return;
        }
        if (data.verifiedCategory) {
          router.replace("/account-update");
          return;
        }
        if (data.application?.status === "pending") {
          router.replace("/verify-author/pending");
          return;
        }
        // No application yet, or the most recent one was rejected —
        // rejected applicants can reapply immediately, no cooldown.
        setCanApply(true);
      });

    fetch("/api/verification/categories")
      .then((response) =>
        response.ok ? (response.json() as Promise<{ categories: CategoryOption[] }>) : null,
      )
      .then((data) => {
        if (!data) return;
        setCategories(data.categories);
        setCategory((current) => current || (data.categories[0]?.slug ?? ""));
      })
      .catch(() => {});
  }, [router]);

  async function handleDocumentChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (file.size > MAX_VERIFICATION_DOCUMENT_BYTES) {
      showToast(`File is too large (max ${MAX_VERIFICATION_DOCUMENT_LABEL}).`);
      return;
    }

    setIsUploading(true);
    setFileName(file.name);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const response = await fetch("/api/verification/documents", { method: "POST", body: formData });
      const body = (await response.json()) as { documentId?: string; error?: string };
      if (!response.ok || !body.documentId) {
        showToast(body.error ?? "Couldn't upload that file — try again.");
        setFileName(null);
        return;
      }
      setDocumentId(body.documentId);
    } finally {
      setIsUploading(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting || isUploading) return;

    if (!notes.trim()) {
      showToast("Add a short note about your work before submitting.");
      return;
    }

    setIsSubmitting(true);
    const response = await fetch("/api/verification/applications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        category,
        notes,
        documentIds: documentId ? [documentId] : [],
      }),
    });
    setIsSubmitting(false);

    const body = (await response.json().catch(() => ({}))) as { error?: string };
    if (!response.ok) {
      showToast(body.error ?? "Couldn't submit your application — try again.");
      return;
    }

    router.push("/verify-author/submitted");
  }

  if (canApply === null) return null;

  return (
    <main className="min-h-screen bg-canvas text-text md:flex md:flex-col md:items-center">
      <div className="hidden h-16 w-full items-center border-b border-border bg-chrome px-8 md:flex">
        <button
          type="button"
          aria-label="Back"
          onClick={() => router.back()}
          className="tap-target flex size-9 items-center justify-center rounded-full text-text transition-colors hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-accent"
        >
          <ArrowLeftIcon className="size-5" />
        </button>
      </div>
      <section className="min-h-screen w-full bg-canvas px-6 py-5 md:min-h-0 md:max-w-[600px] md:px-0 md:py-14">
        <button
          type="button"
          aria-label="Back"
          onClick={() => router.back()}
          className="-ml-2 flex size-8 items-center justify-center rounded-full text-text transition-colors hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-accent md:hidden"
        >
          <ArrowLeftIcon className="size-5" />
        </button>

        <h1 className="mt-4 text-[24px] font-bold leading-7 text-text md:mt-0 md:text-[32px] md:leading-tight">Apply for Verification</h1>
        <p className="mt-2 text-sm leading-5 text-text-muted">
          Tell us about your expertise and what you&apos;d like to publish on Bookween.
        </p>

        <form className="mt-7" noValidate onSubmit={handleSubmit}>
          <label htmlFor="verification-category" className="block text-[15px] font-semibold text-text">
            Choose your category
          </label>
          <div className="relative mt-3">
            <select
              id="verification-category"
              value={category}
              onChange={(event) => setCategory(event.target.value)}
              className="h-12 w-full appearance-none rounded-control border border-border bg-input px-4 pr-10 text-sm text-text outline-none focus:border-accent focus-visible:ring-2 focus-visible:ring-accent"
            >
              {categories.length === 0 && <option value="">Loading categories…</option>}
              {categories.map((option) => (
                <option key={option.slug} value={option.slug}>
                  {option.name}
                </option>
              ))}
            </select>
            <ChevronDownIcon className="pointer-events-none absolute right-3.5 top-1/2 size-4 -translate-y-1/2 text-text-muted" aria-hidden="true" />
          </div>
          <p className="mt-4 text-[12px] leading-4 text-text-muted">
            Select one category that best represents your expertise. Your badge will appear next to your name.
          </p>
          {(() => {
            const selected = categories.find((option) => option.slug === category);
            return selected ? (
              <p className="mt-3 rounded-control border border-border bg-surface px-3 py-2.5 text-[12px] leading-4 text-text-muted">
                <span className="font-semibold text-text">What we look for:</span> {selected.criteria}
              </p>
            ) : null;
          })()}

          <div className="mt-7">
            <h2 className="text-[15px] font-semibold text-text">Document &amp; Notes</h2>
            <p className="mt-3 text-[13px] leading-[1.35] text-text-muted">
              Upload a relevant document (portfolio, published work, credentials) and share your profile links so we can review your background.
            </p>

            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={isUploading}
              className="mt-4 flex h-[66px] w-full flex-col items-center justify-center rounded-control border border-dashed border-border-strong bg-input text-text-muted transition-colors hover:border-accent focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-60"
            >
              <ArrowUpIcon className="size-5 text-accent" aria-hidden="true" />
              <span className="mt-1 text-[13px] leading-4 text-body">
                {isUploading ? "Uploading…" : fileName ? fileName : "Tap to upload a document"}
              </span>
              <span className="mt-0.5 text-[11px] leading-3 text-text-muted">PDF, JPG, PNG - Max 4MB</span>
            </button>
            <input
              ref={inputRef}
              type="file"
              accept="application/pdf,image/jpeg,image/png"
              className="hidden"
              onChange={(event) => void handleDocumentChange(event)}
            />

            <label htmlFor="verification-notes" className="sr-only">Verification notes and links</label>
            <textarea
              id="verification-notes"
              value={notes}
              maxLength={1000}
              onChange={(event) => setNotes(event.target.value)}
              placeholder={"Tell us about your work, expertise, and what kind of article you'd like to publish on Bookween.\n\nInclude your portfolio or profile links (e.g. LinkedIn, personal website, published articles)..."}
              className="mt-4 h-40 w-full resize-none rounded-control border border-border bg-input px-4 py-3 text-[13px] leading-[1.45] text-text outline-none placeholder:text-text-muted/65 focus:border-accent focus-visible:ring-2 focus-visible:ring-accent"
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting || isUploading}
            className="mt-7 flex h-12 w-full items-center justify-center rounded-control bg-accent text-sm font-semibold text-accent-contrast transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? "Submitting…" : "Submit Application"}
          </button>
          {/* Said before they commit, not only after: the one thing an
              applicant wants to know is how long they will be waiting. */}
          <p className="mt-3 text-center text-[12px] leading-4 text-text-muted">
            {REVIEW_TIME_LINE}
          </p>
        </form>
      </section>
      <Toast message={toast} />
    </main>
  );
}
