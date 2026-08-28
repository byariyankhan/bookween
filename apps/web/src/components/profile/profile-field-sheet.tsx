"use client";

import { useRouter } from "next/navigation";
import { useState, type ChangeEvent } from "react";
import { LocationPicker } from "@/components/location/location-picker";
import { MobileBottomSheet } from "@/components/ui/mobile-bottom-sheet";
import { Toast, useToast } from "@/components/ui/toast";
import { UserAvatar } from "@/components/ui/user-avatar";
import { authClient } from "@/lib/auth-client";
import { MAX_IMAGE_UPLOAD_BYTES, MAX_IMAGE_UPLOAD_LABEL } from "@/lib/uploads";

export type ProfileEditField = "photo" | "bio" | "location";

// Tap-to-edit for the owner's own profile: tapping your photo, bio, or
// location opens this sheet with that field's own actions — Update Photo /
// Remove Photo, Edit Bio / Remove Bio, Edit Location / Remove Location —
// per the founder's direction (no separate "Edit Profile" button).
// Everything goes through the same real endpoints Settings uses: photos
// through POST /api/user/avatar + authClient.updateUser, bio/location
// through the partial-update PATCH /api/user/profile ("" clears to null
// server-side, which is what Remove sends).
export function ProfileFieldSheet({
  field,
  name,
  image,
  initialBio,
  initialCountryCode,
  initialRegionCode,
  onClose,
}: {
  field: ProfileEditField;
  name: string;
  image: string | null;
  initialBio: string | null;
  initialCountryCode: string | null;
  initialRegionCode: string | null;
  onClose: () => void;
}) {
  const router = useRouter();
  const [bio, setBio] = useState(initialBio ?? "");
  // Codes, from the same picker onboarding and Settings use. Tap-to-edit
  // used to be a free text box here, which is how a structured location
  // could be replaced by whatever someone typed.
  const [place, setPlace] = useState<{ countryCode: string | null; regionCode: string | null }>({
    countryCode: initialCountryCode ?? null,
    regionCode: initialRegionCode ?? null,
  });
  const [isBusy, setIsBusy] = useState(false);
  const { toast, showToast } = useToast();

  function finish() {
    router.refresh();
    onClose();
  }

  async function handlePhotoChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || isBusy) return;

    if (file.size > MAX_IMAGE_UPLOAD_BYTES) {
      showToast(`Image is too large (max ${MAX_IMAGE_UPLOAD_LABEL})`);
      return;
    }

    setIsBusy(true);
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
      finish();
    } finally {
      setIsBusy(false);
    }
  }

  async function removePhoto() {
    if (isBusy) return;
    setIsBusy(true);
    const { error } = await authClient.updateUser({ image: null });
    setIsBusy(false);
    if (error) {
      showToast("Couldn't remove photo — try again.");
      return;
    }
    finish();
  }

  async function patchProfile(payload: {
    bio?: string;
    countryCode?: string;
    regionCode?: string;
  }) {
    if (isBusy) return;
    setIsBusy(true);
    const response = await fetch("/api/user/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    setIsBusy(false);
    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      showToast(body.error ?? "Couldn't save — try again.");
      return;
    }
    finish();
  }

  const titles: Record<ProfileEditField, string> = {
    photo: "Profile Photo",
    bio: "Bio",
    location: "Location",
  };

  return (
    <div className="fixed inset-0 z-[230]">
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 bg-black/50" />
      <MobileBottomSheet
        ariaLabel={`Edit ${titles[field].toLowerCase()}`}
        onClose={onClose}
        className="absolute inset-x-0 bottom-0 max-h-[calc(100dvh-16px)] overflow-y-auto rounded-t-xl bg-surface px-6 pb-8 pt-10 shadow-[0_-12px_32px_rgb(0_0_0/0.35)] md:inset-x-auto md:left-1/2 md:bottom-auto md:top-1/2 md:w-[400px] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-xl md:border md:border-border"
      >
        <h2 className="text-lg font-bold text-text">{titles[field]}</h2>

        {field === "photo" && (
          <div className="mt-5 flex flex-col gap-3">
            <div className="flex justify-center">
              <UserAvatar name={name} image={image} className="size-20 text-2xl" />
            </div>
            <label
              className={`btn-primary flex h-11 w-full items-center justify-center rounded-control text-sm font-semibold text-accent-contrast transition-opacity hover:opacity-90 ${isBusy ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}
            >
              {isBusy ? "Working…" : "Update Photo"}
              <input type="file" accept="image/*" className="hidden" disabled={isBusy} onChange={handlePhotoChange} />
            </label>
            {image && (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void removePhoto()}
                className="h-11 w-full rounded-control border border-error/50 text-sm font-semibold text-error transition-colors hover:bg-error/10 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Remove Photo
              </button>
            )}
          </div>
        )}

        {field === "bio" && (
          <div className="mt-5 flex flex-col gap-3">
            <textarea
              value={bio}
              maxLength={500}
              rows={4}
              onChange={(event) => setBio(event.target.value)}
              placeholder="Tell readers a little about yourself"
              className="resize-y rounded-sm border border-border bg-input px-3.5 py-3 text-sm text-text outline-none focus:border-accent"
            />
            <span className="-mt-1 text-right text-[11px] text-text-muted">{bio.length}/500</span>
            <button
              type="button"
              disabled={isBusy || bio.trim() === (initialBio ?? "")}
              onClick={() => void patchProfile({ bio })}
              className="btn-primary h-11 w-full rounded-control text-sm font-semibold text-accent-contrast transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isBusy ? "Saving…" : "Update Bio"}
            </button>
            {initialBio && (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void patchProfile({ bio: "" })}
                className="h-11 w-full rounded-control border border-error/50 text-sm font-semibold text-error transition-colors hover:bg-error/10 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Remove Bio
              </button>
            )}
          </div>
        )}

        {field === "location" && (
          <div className="mt-5 flex flex-col gap-4">
            <LocationPicker value={place} onChange={setPlace} disabled={isBusy} />
            <button
              type="button"
              disabled={isBusy || !place.countryCode || !place.regionCode}
              onClick={() =>
                void patchProfile({
                  countryCode: place.countryCode!,
                  regionCode: place.regionCode!,
                })
              }
              className="btn-primary h-11 w-full rounded-control text-sm font-semibold text-accent-contrast transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isBusy ? "Saving…" : "Update Location"}
            </button>
            {/* No "Remove Location". Location is one of the three answers
                the site requires (see server/onboarding.ts) — clearing it
                would send the reader straight back to the onboarding gate
                on their next page load. */}
          </div>
        )}

        <Toast message={toast} />
      </MobileBottomSheet>
    </div>
  );
}
