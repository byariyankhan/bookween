import type { AvatarColor } from "@/lib/types";
import { colorClass } from "./avatar";
import { getInitials } from "@/lib/user-display";

export function UserAvatar({
  name,
  image,
  initials,
  color,
  className = "",
}: {
  name: string;
  image?: string | null;
  // Per-user fallback color (matching the initials-only `Avatar` used
  // elsewhere in a list) — omit to keep the single flat `bg-accent/35` look
  // this component originally had (profile menu, settings, /u/{code}, where
  // there's only ever one avatar on screen, not a list needing distinct
  // colors per person).
  initials?: string;
  color?: AvatarColor;
  className?: string;
}) {
  const base =
    "inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-semibold text-text";
  const fallbackBg = color ? colorClass[color] : "bg-accent/35";

  if (image) {
    return (
      <span className={`${base} ${className}`}>
        {/* eslint-disable-next-line @next/next/no-img-element -- external R2 URL, not a next/image-managed asset */}
        <img src={image} alt="" className="size-full object-cover" />
      </span>
    );
  }

  return (
    <span className={`${base} ${fallbackBg} ${className}`}>
      {initials ?? getInitials(name)}
    </span>
  );
}
