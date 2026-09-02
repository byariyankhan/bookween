import type { AvatarColor } from "@/lib/types";

// The per-user colour ramp behind an initials avatar. The initials-only
// <Avatar> that lived here is gone — UserAvatar (photo-or-initials) is the
// one avatar everywhere, and it reads this map.

export const colorClass: Record<AvatarColor, string> = {
  1: "bg-avatar-1",
  2: "bg-avatar-2",
  3: "bg-avatar-3",
  4: "bg-avatar-4",
  5: "bg-avatar-5",
  6: "bg-avatar-6",
  7: "bg-avatar-7",
  8: "bg-avatar-8",
  9: "bg-avatar-9",
  10: "bg-avatar-10",
  11: "bg-avatar-11",
  12: "bg-avatar-12",
};
