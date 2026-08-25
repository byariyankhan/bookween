"use client";

import { useEffect, useState, type ChangeEvent } from "react";
import { Toast, useToast } from "@/components/ui/toast";
import { UserAvatar } from "@/components/ui/user-avatar";
import { authClient } from "@/lib/auth-client";
import { MAX_IMAGE_UPLOAD_BYTES, MAX_IMAGE_UPLOAD_LABEL } from "@/lib/uploads";
import { MAX_PROFILE_INTERESTS } from "@/lib/reading-interests";
import { useTaxonomy } from "@/lib/use-taxonomy";
import { useMountedSession } from "@/lib/use-mounted-session";

function sameInterests(a: string[], b: string[]) {
  if (a.length !== b.length) return false;
  const sortedA = [...a].sort();
  const sortedB = [...b].sort();
  return sortedA.every((value, index) => value === sortedB[index]);
}

function splitName(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) {
    return { firstName: parts[0] ?? "", lastName: "" };
  }
  return { firstName: parts[0], lastName: parts.slice(1).join(" ") };
}

export function ProfileSettingsForm() {
  const { categories: interestOptions } = useTaxonomy();
  const { data: session, isPending } = useMountedSession();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [bio, setBio] = useState("");
  const [initialBio, setInitialBio] = useState("");
  const [about, setAbout] = useState("");
  const [initialAbout, setInitialAbout] = useState("");
  const [location, setLocation] = useState("");
  const [initialLocation, setInitialLocation] = useState("");
  const [interests, setInterests] = useState<string[]>([]);
  const [initialInterests, setInitialInterests] = useState<string[]>([]);
  const [initialName, setInitialName] = useState("");
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const { toast, showToast } = useToast();
  // Loads the editable fields from the session once it resolves (and again if
  // the signed-in user changes) — adjusting state during render rather than in
  // an effect, per https://react.dev/learn/you-might-not-need-an-effect.
  const [loadedForUserId, setLoadedForUserId] = useState<string | null>(null);

  if (session && session.user.id !== loadedForUserId) {
    const { firstName: f, lastName: l } = splitName(session.user.name);
    setFirstName(f);
    setLastName(l);
    setInitialName(session.user.name);
    setLoadedForUserId(session.user.id);
  }

  useEffect(() => {
    if (session) {
      void fetch("/api/user/profile")
        .then(
          (response) =>
            response.json() as Promise<{
              bio?: string;
              about?: string;
              location?: string;
              interests?: string[];
            }>,
        )
        .then((profile) => {
          const loadedBio = profile.bio ?? "";
          setBio(loadedBio);
          setInitialBio(loadedBio);
          const loadedAbout = profile.about ?? "";
          setAbout(loadedAbout);
          setInitialAbout(loadedAbout);
          const loadedLocation = profile.location ?? "";
          setLocation(loadedLocation);
          setInitialLocation(loadedLocation);
          const loadedInterests = profile.interests ?? [];
          setInterests(loadedInterests);
          setInitialInterests(loadedInterests);
        });
    }

    return () => {
      if (avatarPreview) URL.revokeObjectURL(avatarPreview);
    };
  }, [avatarPreview, session]);

  if (isPending || !session) return null;

  const trimmedFirst = firstName.trim();
  const trimmedLast = lastName.trim();
  const currentName = `${trimmedFirst} ${trimmedLast}`.trim();
  const isDirty =
    trimmedFirst !== "" &&
    trimmedLast !== "" &&
    (currentName !== initialName.trim() ||
      bio.trim() !== initialBio ||
      about.trim() !== initialAbout ||
      location.trim() !== initialLocation ||
      !sameInterests(interests, initialInterests));

  function toggleInterest(topic: string) {
    setInterests((current) => {
      if (current.includes(topic)) return current.filter((value) => value !== topic);
      if (current.length >= MAX_PROFILE_INTERESTS) return current;
      return [...current, topic];
    });
  }

  async function handleSave() {
    if (!isDirty) return;
    setIsSaving(true);
    const { error } = await authClient.updateUser({ name: currentName });
    const profileResponse = await fetch("/api/user/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bio, about, location, interests }),
    });
    setIsSaving(false);

    if (error || !profileResponse.ok) {
      showToast("Couldn't update profile — try again.");
      return;
    }

    setInitialName(currentName);
    setBio(bio.trim());
    setInitialBio(bio.trim());
    setAbout(about.trim());
    setInitialAbout(about.trim());
    setLocation(location.trim());
    setInitialLocation(location.trim());
    setInitialInterests(interests);
    showToast("Profile updated");
  }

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
      const response = await fetch("/api/user/avatar", {
        method: "POST",
        body: formData,
      });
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
    } finally {
      setIsUploadingPhoto(false);
    }
  }

  return (
    <div className="flex flex-col gap-6 rounded-card bg-input px-7 py-8">
      <div>
        <h1 className="text-lg font-semibold text-text">Profile Information</h1>
        <p className="mt-1 text-[13px] text-text-muted">
          Update your personal details and public profile
        </p>
        <div className="mt-4 h-px bg-[#1E2837]" />
      </div>

      <div className="flex items-center gap-4">
        <UserAvatar
          name={session.user.name}
          image={avatarPreview ?? session.user.image}
          className="size-[72px] text-2xl"
        />
        <label
          className={`inline-flex items-center rounded-pill bg-accent px-4 py-2 text-xs font-medium text-text transition-opacity hover:opacity-90 ${isUploadingPhoto ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}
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

      <div className="flex flex-col gap-6 sm:flex-row">
        <div className="flex flex-1 flex-col gap-1.5">
          <label htmlFor="firstName" className="text-[13px] text-text-muted">
            First Name
          </label>
          <input
            id="firstName"
            value={firstName}
            onChange={(event) => setFirstName(event.target.value)}
            className="h-[42px] rounded-[8px] border border-[#1E2837] bg-message-input px-3.5 text-sm text-text outline-none focus:border-accent"
          />
        </div>
        <div className="flex flex-1 flex-col gap-1.5">
          <label htmlFor="lastName" className="text-[13px] text-text-muted">
            Last Name
          </label>
          <input
            id="lastName"
            value={lastName}
            onChange={(event) => setLastName(event.target.value)}
            className="h-[42px] rounded-[8px] border border-[#1E2837] bg-message-input px-3.5 text-sm text-text outline-none focus:border-accent"
          />
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="location" className="text-[13px] text-text-muted">
          Location
        </label>
        <input
          id="location"
          value={location}
          maxLength={100}
          onChange={(event) => setLocation(event.target.value)}
          placeholder="City, Country"
          className="h-[42px] rounded-[8px] border border-[#1E2837] bg-message-input px-3.5 text-sm text-text outline-none focus:border-accent"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="bio" className="text-[13px] text-text-muted">
          Bio
        </label>
        <textarea
          id="bio"
          value={bio}
          maxLength={500}
          onChange={(event) => setBio(event.target.value)}
          placeholder="Tell readers a little about yourself"
          rows={3}
          className="resize-y rounded-[8px] border border-[#1E2837] bg-message-input px-3.5 py-3 text-sm text-text outline-none focus:border-accent"
        />
        <span className="text-right text-[11px] text-text-muted">{bio.length}/500</span>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="about" className="text-[13px] text-text-muted">
          About
        </label>
        <p className="text-[11px] leading-4 text-text-muted/70">
          A detailed introduction shown on your profile&apos;s About tab — your story, your work,
          what you write about.
        </p>
        <textarea
          id="about"
          value={about}
          maxLength={3000}
          onChange={(event) => setAbout(event.target.value)}
          placeholder="Write a detailed introduction about yourself"
          rows={8}
          className="resize-y rounded-[8px] border border-[#1E2837] bg-message-input px-3.5 py-3 text-sm text-text outline-none focus:border-accent"
        />
        <span className="text-right text-[11px] text-text-muted">{about.length}/3000</span>
      </div>

      <div className="flex flex-col gap-1.5">
        <div className="flex items-baseline justify-between">
          <span className="text-[13px] text-text-muted">Reading Interests</span>
          <span className="text-[11px] text-text-muted">
            {interests.length}/{MAX_PROFILE_INTERESTS}
          </span>
        </div>
        <div className="flex flex-wrap gap-2" aria-label="Reading interests">
          {interestOptions.map((option) => {
            const topic = option.slug;
            const isSelected = interests.includes(topic);
            const isDisabled = !isSelected && interests.length >= MAX_PROFILE_INTERESTS;
            return (
              <button
                key={topic}
                type="button"
                aria-pressed={isSelected}
                disabled={isDisabled}
                onClick={() => toggleInterest(topic)}
                className={`h-8 rounded-pill border px-3 text-[12px] font-medium transition-colors focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-40 ${
                  isSelected
                    ? "border-accent bg-accent text-accent-contrast"
                    : "border-[#1E2837] bg-message-input text-body hover:border-text-muted/60"
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          disabled={!isDirty || isSaving}
          onClick={handleSave}
          className="rounded-[8px] bg-accent px-5 py-2.5 text-[13px] font-semibold text-text transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isSaving ? "Saving…" : "Save Changes"}
        </button>
      </div>

      <Toast message={toast} />
    </div>
  );
}
