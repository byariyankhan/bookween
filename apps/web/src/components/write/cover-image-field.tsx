"use client";

import { useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { ImageIcon } from "@/components/ui/icons";
import { Toast, useToast } from "@/components/ui/toast";
import {
  COVER_ASPECT_CLASS,
  COVER_HINT,
  coverImageAdvice,
  type CoverImageAdvice,
} from "@/lib/cover-image";
import { MAX_IMAGE_UPLOAD_BYTES, MAX_IMAGE_UPLOAD_LABEL } from "@/lib/uploads";
import { MAX_COVER_ALT_LENGTH } from "@/lib/publish-validation";

export function CoverImageField({
  coverImageUrl,
  coverImageCredit,
  coverImageAlt,
  onCoverImageChange,
  onCoverImageCreditChange,
  onCoverImageAltChange,
  articleId,
  title,
}: {
  coverImageUrl: string | null;
  coverImageCredit: string | null;
  coverImageAlt: string | null;
  // Passed to the upload so the stored object can be named after the
  // article rather than after whatever the uploader's file was called.
  articleId: string;
  title: string;
  onCoverImageChange: (url: string | null) => void;
  onCoverImageCreditChange: (credit: string | null) => void;
  onCoverImageAltChange: (alt: string | null) => void;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isDraggedOver, setIsDraggedOver] = useState(false);
  // Read off the preview image the field already renders, so it costs no
  // extra request and is present on a reopened draft, not just a fresh
  // upload. Cleared whenever the cover changes so a stale size can never
  // be shown against a new image.
  const [advice, setAdvice] = useState<CoverImageAdvice | null>(null);
  const { toast, showToast } = useToast();

  async function uploadFile(file: File) {
    if (file.size > MAX_IMAGE_UPLOAD_BYTES) {
      showToast(`Image is too large (max ${MAX_IMAGE_UPLOAD_LABEL})`);
      return;
    }

    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("kind", "cover");
      formData.append("articleId", articleId);
      formData.append("title", title);
      const response = await fetch("/api/upload/image", { method: "POST", body: formData });
      const body = (await response.json().catch(() => ({}))) as { url?: string; error?: string };
      if (response.ok && body.url) {
        setAdvice(null);
        onCoverImageChange(body.url);
      } else {
        showToast(body.error ?? "Couldn't upload image — try again.");
      }
    } finally {
      setIsUploading(false);
    }
  }

  function handleCoverChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    void uploadFile(file);
  }

  function handleDragOver(event: DragEvent<HTMLButtonElement>) {
    event.preventDefault();
    if (!isDraggedOver) setIsDraggedOver(true);
  }

  function handleDragLeave() {
    setIsDraggedOver(false);
  }

  function handleDrop(event: DragEvent<HTMLButtonElement>) {
    event.preventDefault();
    setIsDraggedOver(false);
    const file = event.dataTransfer.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      showToast("Drop an image file to set it as the cover.");
      return;
    }
    void uploadFile(file);
  }

  // The box IS 16:9 — the ratio every surface that renders a cover uses.
  // A fixed pixel height could not be: it made the preview 1.94:1 on a
  // phone and 2.54:1 in the desktop sidebar, so the writer never saw the
  // crop the reader would get.
  const boxClass = `w-full ${COVER_ASPECT_CLASS}`;

  return (
    <div>
      <p className="mb-2 hidden text-xs font-medium text-text-muted md:block">Cover Image</p>
      {coverImageUrl ? (
        <div className={`relative overflow-hidden rounded-control ${boxClass}`}>
          {/* eslint-disable-next-line @next/next/no-img-element -- external R2 URL */}
          <img
            src={coverImageUrl}
            alt=""
            className="size-full object-cover"
            onLoad={(event) => {
              const img = event.currentTarget;
              setAdvice(coverImageAdvice(img.naturalWidth, img.naturalHeight));
            }}
          />
          <button
            type="button"
            aria-label="Remove cover image"
            onClick={() => onCoverImageChange(null)}
            className="absolute right-2 top-2 flex size-6 items-center justify-center rounded-full bg-black/60 text-sm text-text hover:bg-black/80"
          >
            ×
          </button>
        </div>
      ) : (
        <button
          type="button"
          disabled={isUploading}
          onClick={() => fileInputRef.current?.click()}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`flex flex-col items-center justify-center gap-1.5 rounded-control border border-dashed bg-message-input text-text-muted transition-colors hover:border-accent disabled:opacity-60 ${
            isDraggedOver ? "border-accent bg-accent/[0.06]" : "border-border"
          } ${boxClass}`}
        >
          <ImageIcon className="size-5" aria-hidden="true" />
          {/* Visible on a phone too, now that the box is 16:9 and has the
              room. The size a writer should aim for belongs where they are
              about to choose a file, not in a help page nobody opens. */}
          <span className="text-[11px]">
            {isUploading ? "Uploading…" : isDraggedOver ? "Drop to upload" : "Add or drop a cover image"}
          </span>
          <span className="text-[10px] text-text-faint">{COVER_HINT}</span>
        </button>
      )}
      {/* The real stored size, once the preview has loaded — and what it
          costs when it is under the minimum or off 16:9. Advisory only:
          the founder's call is that nothing here refuses an upload, so a
          phone photo or an old picture still publishes. */}
      {coverImageUrl && advice?.text ? (
        <p
          className={`mt-1.5 text-[11px] leading-4 ${
            advice.tone === "warn" ? "text-error" : "text-text-faint"
          }`}
        >
          {advice.text}
        </p>
      ) : null}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleCoverChange}
      />
      <label className="mt-2 flex h-7 items-center gap-1.5 text-[11px] text-text-muted">
        <span aria-hidden="true">©</span>
        <input
          value={coverImageCredit ?? ""}
          onChange={(event) => onCoverImageCreditChange(event.target.value || null)}
          placeholder="Image credit (optional)"
          maxLength={240}
          className="min-w-0 flex-1 bg-transparent text-[11px] text-body outline-none placeholder:text-text-muted focus-visible:ring-2 focus-visible:ring-accent"
        />
      </label>

      {/* Alt text lives with the picture it describes. Publishing REFUSES a
          cover with no alt text, and until now the only place to type it
          was the Publish Settings screen — so the editor showed the
          refusal with no way to answer it (founder, 2026-08-28). Only
          rendered when there IS a cover: alt text for no image is nothing. */}
      {coverImageUrl && (
        <label className="mt-2 block">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-text-muted">
            Alt text
          </span>
          <textarea
            value={coverImageAlt ?? ""}
            onChange={(event) => onCoverImageAltChange(event.target.value || null)}
            placeholder="Describe the image for a reader who can't see it"
            maxLength={MAX_COVER_ALT_LENGTH}
            rows={2}
            className="mt-1 w-full resize-none rounded-control border border-border bg-input px-3 py-2 text-[13px] leading-5 text-text outline-none transition-colors placeholder:text-text-muted focus:border-accent"
          />
        </label>
      )}
      <Toast message={toast} />
    </div>
  );
}
