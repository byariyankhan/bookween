"use client";

import { MapPinIcon } from "@/components/ui/icons";

// The location line under a profile name — an edit target on your own
// profile, plain text on anyone else's, absent when there is nothing to
// show. Reader and writer profiles carried it as two identical copies.
export function ProfileLocation({
  location,
  isOwnProfile,
  onEdit,
}: {
  location: string | null;
  isOwnProfile: boolean;
  onEdit: () => void;
}) {
  if (isOwnProfile) {
    return (
      <button
        type="button"
        aria-label="Edit or remove location"
        onClick={onEdit}
        className="inline-flex items-center gap-1 hover:text-text focus-visible:ring-2 focus-visible:ring-accent md:gap-1.5"
      >
        <MapPinIcon className="size-3 md:size-4" aria-hidden="true" />
        {location || <span className="italic">Add location</span>}
      </button>
    );
  }
  if (!location) return null;
  return (
    <span className="inline-flex items-center gap-1 md:gap-1.5">
      <MapPinIcon className="size-3 md:size-4" aria-hidden="true" />
      {location}
    </span>
  );
}
