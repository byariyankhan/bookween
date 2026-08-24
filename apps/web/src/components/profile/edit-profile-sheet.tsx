"use client";

import { useRouter } from "next/navigation";
import { useState, type ChangeEvent } from "react";
import { MobileBottomSheet } from "@/components/ui/mobile-bottom-sheet";
import { Toast, useToast } from "@/components/ui/toast";
import { UserAvatar } from "@/components/ui/user-avatar";
import { authClient } from "@/lib/auth-client";
import { MAX_IMAGE_UPLOAD_BYTES, MAX_IMAGE_UPLOAD_LABEL } from "@/lib/uploads";

// Quick profile editing right from the owner's own profile page (both the
// Reader and Writer mobile layouts open this) — photo, bio, and location,
// the three things the user asked to be editable in place. Everything goes
// through the same real endpoints Settings already uses: the photo through
// POST /api/user/avatar + authClient.updateUser, bio/location through the
// partial-update PATCH /api/user/profile. Settings remains the full editor
// (interests, languages, long-form about, name).
export function EditProfileSheet({
  name,
  image,
  initialBio,
  initialLocation,
  onClose,
}: {
  name: string;
  image: string | null;
  initialBio: string | null;
  initialLocation: string | null;
  onClose: () => void;
}) {
  const router = useRouter();
  const [bio, setBio] = useState(initialBio ?? "");
  const [location, setLocation] = useState(initialLocation ?? "");
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const { toast, showToast } = useToast();

  const isDirty = bio.trim() !== (initialBio ?? "") || location.trim() !== (initialLocation ?? "");

  async function handlePhotoChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (file.size > MAX_IMAGE_UPLOAD_BYTES) {
      showToast(`Image is too large (max ${MAX_IMAGE_UPLOAD_LABEL})`);
      return;
    }

    setAvatarPreview((previous) => {
      if (previous) URL.revokeObjectURL(previous);
      return URL.createObjectURL(file);
    });

    setIsUploadingPhoto(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const response = await fetch("/api/user/avatar", { method: "POST", body: formData });
      const body = (await response.json()) as { url?: string; error?: string };

      if (!response.ok || !body.url) {
        showToast(body.error ?? "Couldn't upload photo — try again.");
        return;
      }

      const { error } = await authClient.updateUser({ image: body.url });
      if (error) {
        showToast("Couldn't save photo — try again.");
        return;
      }

      showToast("Photo updated");
      // The page's avatar is server-rendered from the DB — refresh so it
      // shows the new photo everywhere, not just in this sheet's preview.
      router.refresh();
    } finally {
      setIsUploadingPhoto(false);
    }
  }

  async function handleSave() {
    if (!isDirty || isSaving) return;
    setIsSaving(true);
    const response = await fetch("/api/user/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bio, location }),
    });
    setIsSaving(false);

    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      showToast(body.error ?? "Couldn't update profile — try again.");
      return;
    }

    router.refresh();
    onClose();
  }

  return (
    <div className="fixed inset-0 z-[230]">
      <button
        type="button"
        aria-label="Close profile editor"
        onClick={onClose}
        className="absolute inset-0 bg-black/50"
      />
      <MobileBottomSheet
        ariaLabel="Edit profile"
        onClose={onClose}
        className="absolute inset-x-0 bottom-0 max-h-[calc(100dvh-16px)] overflow-y-auto rounded-t-[20px] bg-surface px-6 pb-8 pt-10 shadow-[0_-12px_32px_rgb(0_0_0/0.35)] md:inset-x-auto md:left-1/2 md:bottom-auto md:top-1/2 md:w-[400px] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-[20px] md:border md:border-border"
      >
        <h2 className="text-lg font-bold text-text">Edit Profile</h2>

        <div className="mt-5 flex items-center gap-4">
          <UserAvatar name={name} image={avatarPreview ?? image} className="size-16 text-xl" />
          <label
            className={`inline-flex items-center rounded-pill bg-accent px-4 py-2 text-xs font-semibold text-accent-contrast transition-opacity hover:opacity-90 ${isUploadingPhoto ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}
          >
            {isUploadingPhoto ? "Uploading…" : "Change Photo"}
            <input
              type="file"
              accept="image/*"
              className="hidden"
              disabled={isUploadingPhoto}
              onChange={handlePhotoChange}
            />
          </label>
        </div>

        <div className="mt-5 flex flex-col gap-1.5">
          <label htmlFor="edit-profile-bio" className="text-[13px] text-text-muted">
            Bio
          </label>
          <textarea
            id="edit-profile-bio"
            value={bio}
            maxLength={500}
            rows={3}
            onChange={(event) => setBio(event.target.value)}
            placeholder="Tell readers a little about yourself"
            className="resize-y rounded-[8px] border border-border bg-input px-3.5 py-3 text-sm text-text outline-none focus:border-accent"
          />
          <span className="text-right text-[11px] text-text-muted">{bio.length}/500</span>
        </div>

        <div className="mt-2 flex flex-col gap-1.5">
          <label htmlFor="edit-profile-location" className="text-[13px] text-text-muted">
            Location
          </label>
          <input
            id="edit-profile-location"
            value={location}
            maxLength={100}
            onChange={(event) => setLocation(event.target.value)}
            placeholder="City, Country"
            className="h-[42px] rounded-[8px] border border-border bg-input px-3.5 text-sm text-text outline-none focus:border-accent"
          />
        </div>

        <div className="mt-6 flex gap-3">
          <button
            type="button"
            onClick={onClose}
            className="h-11 flex-1 rounded-pill border border-border text-sm font-semibold text-text transition-colors hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-accent"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!isDirty || isSaving}
            onClick={() => void handleSave()}
            className="btn-primary h-11 flex-1 rounded-pill text-sm font-semibold text-accent-contrast transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSaving ? "Saving…" : "Save"}
          </button>
        </div>

        <Toast message={toast} />
      </MobileBottomSheet>
    </div>
  );
}
