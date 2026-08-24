import type { AvatarColor } from "@/lib/types";
import { extractPlainText } from "@/lib/tiptap-content";

const WORDS_PER_MINUTE = 200;

// Unrounded — for averaging across several articles (e.g. the Reader
// profile's reading-activity stats) before formatting to one decimal.
// `estimateReadMinutes` (the "X min read" card badge) rounds this to a
// whole minute for a single article; that rounding would compound error
// if applied before an average instead of after.
export function estimateReadMinutesRaw(content: unknown): number {
  const wordCount = extractPlainText(content).trim().split(/\s+/).filter(Boolean).length;
  return wordCount / WORDS_PER_MINUTE;
}

export function estimateReadMinutes(content: unknown): number {
  return Math.max(1, Math.round(estimateReadMinutesRaw(content)));
}

// "en-GB" (not "en-US") specifically for the day-month-year *ordering* —
// e.g. "14 Feb 2026", not "Feb 14, 2026".
export function formatShortDate(date: Date): string {
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function hashId(id: string): number {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  }
  return hash;
}

// Stable per-author color so the same real author always gets the same
// avatar color across cards/renders, without needing to store one.
export function colorForId(id: string): AvatarColor {
  return ((hashId(id) % 12) + 1) as AvatarColor;
}

// Same 12-color palette as globals.css's --color-avatar-1..12, as literal hex
// — for the one place (NotificationsSystem) that needs an inline hex value
// instead of a Tailwind class, so a given user's color still matches between
// the two rather than being a second, unrelated palette.
const AVATAR_HEX = [
  "#1e7864",
  "#8c50a0",
  "#285aa0",
  "#b43c50",
  "#146450",
  "#503c8c",
  "#a06428",
  "#285078",
  "#642850",
  "#3c825a",
  "#965032",
  "#326496",
];

export function avatarHexForId(id: string): string {
  return AVATAR_HEX[hashId(id) % 12];
}

export function formatRelativeTime(date: Date): string {
  const seconds = Math.max(0, (Date.now() - date.getTime()) / 1000);

  if (seconds < 60) return "Just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return `${weeks}w ago`;
  return formatShortDate(date);
}

// Same thresholds as formatRelativeTime, no "ago" suffix — matches the
// NotificationsSystem fixture's compact style ("2m", "1h", "3d").
export function formatShortRelativeTime(date: Date): string {
  const seconds = Math.max(0, (Date.now() - date.getTime()) / 1000);

  if (seconds < 60) return "now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d`;
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return `${weeks}w`;
  return formatShortDate(date);
}
