"use client";

import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeftIcon, ArrowUpIcon, ChevronDownIcon } from "@/components/ui/icons";
import { Toast, useToast } from "@/components/ui/toast";

const MAX_DOCUMENT_BYTES = 4 * 1024 * 1024;
const acceptedDocumentTypes = new Set(["application/pdf", "image/jpeg", "image/png"]);

export function VerifyAuthorApplication() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const { toast, showToast } = useToast();
  const [category, setCategory] = useState("Writer");
  const [document, setDocument] = useState<File | null>(null);
  const [notes, setNotes] = useState("");

  function handleDocumentChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!acceptedDocumentTypes.has(file.type) || file.size > MAX_DOCUMENT_BYTES) {
      showToast("Upload a PDF, JPG, or PNG file up to 4 MB.");
      return;
    }

    setDocument(file);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!notes.trim()) {
      showToast("Add a short note about your work before submitting.");
      return;
    }

    showToast("Verification applications are not available yet.");
  }

  return (
    <main className="min-h-screen bg-canvas text-text md:flex md:justify-center md:bg-[#050912] md:py-8">
      <section className="min-h-screen w-full bg-canvas px-6 py-5 md:min-h-[812px] md:max-w-[375px] md:rounded-[32px] md:shadow-card">
        <button
          type="button"
          aria-label="Back"
          onClick={() => router.back()}
          className="-ml-2 flex size-8 items-center justify-center rounded-full text-text transition-colors hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-accent"
        >
          <ArrowLeftIcon className="size-5" />
        </button>

        <h1 className="mt-4 text-[24px] font-bold leading-7 text-text">Apply for Verification</h1>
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
              className="h-12 w-full appearance-none rounded-control border border-[#33404D] bg-input px-4 pr-10 text-sm text-text outline-none focus:border-accent focus-visible:ring-2 focus-visible:ring-accent"
            >
              <option>Writer</option>
              <option>Journalist</option>
              <option>Researcher</option>
              <option>Educator</option>
              <option>Artist</option>
              <option>Industry Expert</option>
            </select>
            <ChevronDownIcon className="pointer-events-none absolute right-3.5 top-1/2 size-4 -translate-y-1/2 text-text-muted" aria-hidden="true" />
          </div>
          <p className="mt-4 text-[12px] leading-4 text-text-muted">
            Select one category that best represents your expertise. Your badge will appear next to your name.
          </p>

          <div className="mt-7">
            <h2 className="text-[15px] font-semibold text-text">Document &amp; Notes</h2>
            <p className="mt-3 text-[13px] leading-[1.35] text-text-muted">
              Upload relevant documents (portfolio, published work, credentials) and share your profile links so we can review your background.
            </p>

            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="mt-4 flex h-[66px] w-full flex-col items-center justify-center rounded-control border border-dashed border-[#465267] bg-input text-text-muted transition-colors hover:border-accent focus-visible:ring-2 focus-visible:ring-accent"
            >
              <ArrowUpIcon className="size-5 text-accent" aria-hidden="true" />
              <span className="mt-1 text-[13px] leading-4 text-body">
                {document ? document.name : "Tap to upload documents"}
              </span>
              <span className="mt-0.5 text-[11px] leading-3 text-text-muted">PDF, JPG, PNG - Max 4MB</span>
            </button>
            <input
              ref={inputRef}
              type="file"
              accept="application/pdf,image/jpeg,image/png"
              className="hidden"
              onChange={handleDocumentChange}
            />

            <label htmlFor="verification-notes" className="sr-only">Verification notes and links</label>
            <textarea
              id="verification-notes"
              value={notes}
              maxLength={1000}
              onChange={(event) => setNotes(event.target.value)}
              placeholder={"Tell us about your work, expertise, and what kind of article you'd like to publish on Bookween.\n\nInclude your portfolio or profile links (e.g. LinkedIn, personal website, published articles)..."}
              className="mt-4 h-40 w-full resize-none rounded-control border border-[#33404D] bg-input px-4 py-3 text-[13px] leading-[1.45] text-text outline-none placeholder:text-text-muted/65 focus:border-accent focus-visible:ring-2 focus-visible:ring-accent"
            />
          </div>

          <button
            type="submit"
            className="mt-7 flex h-12 w-full items-center justify-center rounded-pill bg-accent text-sm font-semibold text-accent-contrast transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent"
          >
            Submit Application
          </button>
        </form>
      </section>
      <Toast message={toast} />
    </main>
  );
}
