import { profileImageAlt } from "@/lib/media-keys";
import type { AvatarColor } from "@/lib/types";
import { colorClass } from "./avatar";
import { getInitials } from "@/lib/user-display";

export function UserAvatar({
  name,
  image,
  initials,
  color,
  isOnline = false,
  indicatorSize = "default",
  className = "",
  alt,
}: {
  name: string;
  image?: string | null;
  // Per-user fallback color (matching the initials-only `Avatar` used
  // elsewhere in a list) — omit to keep the single flat `bg-accent/35` look
  // this component originally had (profile menu, settings, /u/{code}, where
  // there's only ever one avatar on screen, not a list needing distinct
  // colors per person).
  initials?: string;
  isOnline?: boolean;
  indicatorSize?: "default" | "profile";
  color?: AvatarColor;
  className?: string;
  // Defaults to naming the person. Pass "" where the name is already
  // written right beside the avatar, so a screen reader does not read it
  // twice — in a list row the picture is decoration, on a profile it is not.
  alt?: string;
}) {
  const base =
    "flex shrink-0 items-center justify-center overflow-hidden rounded-full font-semibold text-text";
  const fallbackBg = color ? colorClass[color] : "bg-accent/35";

  const avatar = image ? (
    <span className={`${base} ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- external R2 URL, not a next/image-managed asset */}
      <img src={image} alt={alt ?? profileImageAlt(name)} className="size-full object-cover" />
    </span>
  ) : (
    <span className={`${base} ${fallbackBg} ${className}`}>
      {initials ?? getInitials(name)}
    </span>
  );

  return (
    // w-fit, not just inline-block: as a flex or grid item this wrapper is
    // blockified and stretches on the cross axis, which in a flex-col puts
    // the presence dot at the far right of the row instead of on the photo.
    <span className="relative inline-block w-fit shrink-0 align-top">
      {avatar}
      {isOnline && (
        <span
          aria-label="Online"
          className={`absolute flex items-center justify-center rounded-full bg-canvas ${
            indicatorSize === "profile"
              ? "bottom-[6px] right-[6px] size-[18px]"
              : "bottom-0 right-0 size-3 border-2 border-canvas"
          }`}
        >
          <span
            className={`rounded-full bg-online ${
              indicatorSize === "profile" ? "size-[12px]" : "size-2"
            }`}
          />
        </span>
      )}
    </span>
  );
}
