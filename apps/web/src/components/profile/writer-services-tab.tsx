"use client";

import { uuidv7 } from "uuidv7";
import { serviceImageAlt } from "@/lib/media-keys";
import { useRef, useState } from "react";
import { MobileBottomSheet } from "@/components/ui/mobile-bottom-sheet";
import { Toast, useToast } from "@/components/ui/toast";
import { ImageIcon, LinkIcon, TrashIcon } from "@/components/ui/icons";
import { MAX_IMAGE_UPLOAD_BYTES, MAX_IMAGE_UPLOAD_LABEL } from "@/lib/uploads";
import {
  addServiceLabel,
  MAX_SERVICE_TITLE_LENGTH,
  MAX_WRITER_SERVICES,
  type WriterServiceItem,
} from "@/lib/writer-services";

// The writer profile's Books/Portfolio/Services tab — ONE shared
// implementation rendered by both the mobile and desktop writer profiles
// so the two breakpoints can't drift. Every card is an outbound link
// (book store, portfolio piece, service page) opened in a new tab; the
// owner curates the list in place with the add sheet and remove buttons.
export function WriterServicesTab({
  items: initialItems,
  isOwnProfile,
  tabLabel,
}: {
  items: WriterServiceItem[];
  isOwnProfile: boolean;
  // The resolved tab label — the automatic Books/Portfolio/Services
  // mapping, or the admin's per-category override from the dashboard.
  tabLabel: string;
}) {
  const [items, setItems] = useState(initialItems);
  const [showAddSheet, setShowAddSheet] = useState(false);
  const { toast, showToast } = useToast();

  const addLabel = addServiceLabel(tabLabel);
  // Book covers are portrait — the Books tab renders 2:3 cards (bookstore
  // convention) while Portfolio/Services keep the site's 16:9 thumbnails.
  const isPortrait = tabLabel === "Books";

  async function removeItem(item: WriterServiceItem) {
    if (!window.confirm(`Remove "${item.title}" from your profile?`)) return;
    const response = await fetch(`/api/services/${item.id}`, { method: "DELETE" });
    if (response.ok) {
      setItems((current) => current.filter((entry) => entry.id !== item.id));
    } else {
      showToast("Couldn't remove the item — try again.");
    }
  }

  return (
    <div>
      {isOwnProfile && (
        <p className="mb-3 text-xs text-text-muted">
          {items.length}/{MAX_WRITER_SERVICES} items
        </p>
      )}

      {isOwnProfile && items.length < MAX_WRITER_SERVICES && (
        <button
          type="button"
          onClick={() => setShowAddSheet(true)}
          className="mb-5 flex w-full flex-col items-center gap-2 rounded-card border border-dashed border-border bg-transparent px-6 py-8 transition-colors hover:border-accent focus-visible:ring-2 focus-visible:ring-accent"
        >
          <span className="flex size-9 items-center justify-center rounded-full border border-accent text-lg font-semibold text-accent">
            +
          </span>
          <span className="text-sm font-bold text-text">{addLabel}</span>
          <span className="text-xs text-text-muted">
            Add a cover photo, a title, and the link visitors should open.
          </span>
        </button>
      )}

      {items.length === 0 ? (
        !isOwnProfile && (
          <p className="py-12 text-center text-sm text-text-muted">
            No {tabLabel.toLowerCase()} listed yet.
          </p>
        )
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          {items.map((item) => (
            <div key={item.id} className="group relative">
              <a
                href={item.url}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="block overflow-hidden rounded-card border border-border bg-surface transition-transform hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-accent"
              >
                {item.coverImageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element -- external R2 URL
                  <img
                    src={item.coverImageUrl}
                    alt={serviceImageAlt(item.title)}
                    className={`w-full object-cover ${isPortrait ? "aspect-[2/3]" : "aspect-video"}`}
                  />
                ) : (
                  <div
                    className={`flex w-full items-center justify-center bg-message-input ${isPortrait ? "aspect-[2/3]" : "aspect-video"}`}
                  >
                    <ImageIcon className="size-6 text-text-muted" aria-hidden="true" />
                  </div>
                )}
                <div className="p-3">
                  <p className="line-clamp-2 text-sm font-semibold text-text">{item.title}</p>
                  <span className="mt-2 inline-flex max-w-full items-center gap-1.5 rounded-full bg-message-input px-2.5 py-1 text-[11px] text-text-muted">
                    <LinkIcon className="size-3 shrink-0 text-accent" aria-hidden="true" />
                    <span className="truncate">{hostnameOf(item.url)}</span>
                  </span>
                </div>
              </a>
              {isOwnProfile && (
                <button
                  type="button"
                  aria-label={`Remove ${item.title}`}
                  onClick={() => removeItem(item)}
                  className="absolute right-2 top-2 flex size-8 items-center justify-center rounded-full bg-canvas/80 text-text-muted transition-colors hover:text-error focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <TrashIcon className="size-4" aria-hidden="true" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {showAddSheet && (
        <AddServiceSheet
          addLabel={addLabel}
          isPortrait={isPortrait}
          onClose={() => setShowAddSheet(false)}
          onAdded={(item) => {
            setItems((current) => [...current, item]);
            setShowAddSheet(false);
          }}
        />
      )}
      <Toast message={toast} />
    </div>
  );
}

function hostnameOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

function AddServiceSheet({
  addLabel,
  isPortrait,
  onClose,
  onAdded,
}: {
  addLabel: string;
  isPortrait: boolean;
  onClose: () => void;
  onAdded: (item: WriterServiceItem) => void;
}) {
  // The id is minted here rather than by the server, because the cover
  // image is uploaded BEFORE the row exists and its storage key has to sit
  // under this item's own folder. The create call below sends the same id;
  // the upload route refuses it if a row under it already belongs to
  // someone else.
  const [itemId] = useState(() => uuidv7());
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [coverImageUrl, setCoverImageUrl] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleCoverChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > MAX_IMAGE_UPLOAD_BYTES) {
      setError(`Image is too large (max ${MAX_IMAGE_UPLOAD_LABEL}).`);
      return;
    }
    setError(null);
    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("kind", "service");
      formData.append("serviceId", itemId);
      formData.append("title", title);
      const response = await fetch("/api/upload/image", { method: "POST", body: formData });
      const data = (await response.json().catch(() => ({}))) as { url?: string; error?: string };
      if (response.ok && data.url) {
        setCoverImageUrl(data.url);
      } else {
        setError(data.error ?? "Couldn't upload the image — try again.");
      }
    } finally {
      setIsUploading(false);
    }
  }

  async function handleSave() {
    setError(null);
    setIsSaving(true);
    try {
      const response = await fetch("/api/services", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: itemId, title, url, coverImageUrl }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        item?: WriterServiceItem;
        error?: string;
      };
      if (response.ok && data.item) {
        onAdded(data.item);
      } else {
        setError(data.error ?? "Couldn't save — try again.");
      }
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[130]">
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="absolute inset-0 bg-black/60"
      />
      <MobileBottomSheet
        ariaLabel={addLabel}
        onClose={onClose}
        className="absolute inset-x-0 bottom-0 max-h-[calc(100dvh-16px)] overflow-y-auto rounded-t-[20px] bg-surface px-6 pb-8 pt-10 shadow-[0_-12px_32px_rgb(0_0_0/0.35)] md:inset-x-auto md:left-1/2 md:bottom-auto md:top-1/2 md:w-[500px] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-[20px] md:border md:border-border"
      >
        <h2 className="text-lg font-bold text-text">{addLabel}</h2>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={isUploading}
          className={`mt-4 flex items-center justify-center overflow-hidden rounded-card border border-dashed border-border bg-message-input text-sm text-text-muted transition-colors hover:border-accent focus-visible:ring-2 focus-visible:ring-accent ${
            isPortrait ? "mx-auto aspect-[2/3] w-[55%]" : "aspect-video w-full"
          }`}
        >
          {coverImageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- external R2 URL
            <img src={coverImageUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            <span className="flex flex-col items-center gap-1.5">
              <ImageIcon className="size-6 text-accent" aria-hidden="true" />
              <span className="text-sm font-semibold text-text">
                {isUploading ? "Uploading..." : "Upload a cover photo"}
              </span>
              <span className="text-xs">{isPortrait ? "Recommended: portrait book cover" : "Recommended: 16:9 ratio"}</span>
            </span>
          )}
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleCoverChange}
          className="hidden"
        />

        <label className="mt-4 block text-xs font-semibold uppercase tracking-wide text-text-muted">
          Title
          <input
            type="text"
            value={title}
            maxLength={MAX_SERVICE_TITLE_LENGTH}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="e.g. 1:1 Consultation Session"
            className="mt-1.5 h-11 w-full rounded-control border border-border bg-message-input px-3 text-sm font-normal normal-case tracking-normal text-text placeholder:text-text-muted outline-none focus:border-accent"
          />
        </label>

        <label className="mt-4 block text-xs font-semibold uppercase tracking-wide text-text-muted">
          Link
          <span className="relative mt-1.5 block">
            <LinkIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-accent" aria-hidden="true" />
            <input
              type="url"
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              placeholder="https://..."
              className="h-11 w-full rounded-control border border-border bg-message-input pl-10 pr-3 text-sm font-normal normal-case tracking-normal text-text placeholder:text-text-muted outline-none focus:border-accent"
            />
          </span>
        </label>
        <p className="mt-1.5 text-[11px] text-text-muted">
          Visitors who tap this item open your link in a new tab.
        </p>

        {error && <p className="mt-3 text-sm text-error">{error}</p>}

        <div className="mt-6 flex gap-3">
          <button
            type="button"
            onClick={onClose}
            className="h-11 flex-1 rounded-full border border-border text-sm font-semibold text-text transition-colors hover:bg-message-input"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving || isUploading || !title.trim() || !url.trim()}
            className="h-11 flex-1 rounded-full bg-accent text-sm font-semibold text-white transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSaving ? "Saving..." : "Save"}
          </button>
        </div>
      </MobileBottomSheet>
    </div>
  );
}
