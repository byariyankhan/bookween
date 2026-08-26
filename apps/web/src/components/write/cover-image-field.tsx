"use client";

import { useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { ImageIcon } from "@/components/ui/icons";
import { Toast, useToast } from "@/components/ui/toast";
import { MAX_IMAGE_UPLOAD_BYTES, MAX_IMAGE_UPLOAD_LABEL } from "@/lib/uploads";

export function CoverImageField({
  coverImageUrl,
  coverImageCredit,
  onCoverImageChange,
  onCoverImageCreditChange,
  size = "sidebar",
  articleId,
  title,
}: {
  coverImageUrl: string | null;
  coverImageCredit: string | null;
  // Passed to the upload so the stored object can be named after the
  // article rather than after whatever the uploader's file was called.
  articleId: string;
  title: string;
  onCoverImageChange: (url: string | null) => void;
  onCoverImageCreditChange: (credit: string | null) => void;
  // "sidebar" matches the desktop settings panel's fixed small box;
  // "inline" fills the mobile content column width.
  size?: "sidebar" | "inline";
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isDraggedOver, setIsDraggedOver] = useState(false);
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

  const boxClass =
    size === "inline"
      ? "h-[180px] w-full"
      : "h-[135px] w-[240px]";

  return (
    <div>
      <p className="mb-2 hidden text-xs font-medium text-text-muted md:block">Cover Image</p>
      {coverImageUrl ? (
        <div className={`relative overflow-hidden rounded-control ${boxClass}`}>
          {/* eslint-disable-next-line @next/next/no-img-element -- external R2 URL */}
          <img src={coverImageUrl} alt="" className="size-full object-cover" />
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
            isDraggedOver ? "border-accent bg-accent/[0.06]" : "border-[#1E2837]"
          } ${boxClass}`}
        >
          <ImageIcon className="size-5" aria-hidden="true" />
          <span className="hidden text-[11px] md:inline">
            {isUploading ? "Uploading…" : isDraggedOver ? "Drop to upload" : "Add or drop a cover image"}
          </span>
        </button>
      )}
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
      <Toast message={toast} />
    </div>
  );
}
