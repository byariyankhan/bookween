"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { ImageIcon } from "@/components/ui/icons";
import { Toast, useToast } from "@/components/ui/toast";
import { MAX_IMAGE_UPLOAD_BYTES, MAX_IMAGE_UPLOAD_LABEL } from "@/lib/uploads";

export function CoverImageField({
  coverImageUrl,
  onCoverImageChange,
  size = "sidebar",
}: {
  coverImageUrl: string | null;
  onCoverImageChange: (url: string | null) => void;
  // "sidebar" matches the desktop settings panel's fixed small box;
  // "inline" fills the mobile content column width.
  size?: "sidebar" | "inline";
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const { toast, showToast } = useToast();

  async function handleCoverChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (file.size > MAX_IMAGE_UPLOAD_BYTES) {
      showToast(`Image is too large (max ${MAX_IMAGE_UPLOAD_LABEL})`);
      return;
    }

    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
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

  const boxClass =
    size === "inline"
      ? "h-[200px] w-full"
      : "h-[135px] w-[240px]";

  return (
    <div>
      <p className="mb-2 text-xs font-medium text-text-muted">Cover Image</p>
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
          className={`flex flex-col items-center justify-center gap-1.5 rounded-control border border-dashed border-[#1E2837] bg-message-input text-text-muted transition-colors hover:border-accent disabled:opacity-60 ${boxClass}`}
        >
          <ImageIcon className="size-5" aria-hidden="true" />
          <span className="text-[11px]">{isUploading ? "Uploading…" : "Add cover image"}</span>
        </button>
      )}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleCoverChange}
      />
      <Toast message={toast} />
    </div>
  );
}
