// The writer profile's tab list, and the mapping between a tab and the
// `?tab=` value that names it.
//
// This lives in a plain module, NOT in writer-profile.tsx, for a reason
// this repo has already paid for once: every export of a `"use client"`
// module becomes a client REFERENCE when a server component imports it, so
// calling one on the server throws (or, worse, renders as serialized
// function source — which is exactly how SCREEN_CARD once shipped onto two
// live pages). The route resolves the tab on the server, so the resolver
// cannot live beside the component that consumes it.
//
// A tab is otherwise local state — clicking one does not change the URL —
// but a link from ELSEWHERE has to be able to name which shelf it means.
// 08.05's "Members-only articles" row is the case that forced this: it
// promised a destination and landed on the default Articles tab, so the
// reader still had to find the right tab themselves.

export const WRITER_PROFILE_TABS = [
  "Articles",
  "Member-only",
  "Series",
  "Services",
  "About",
] as const;

export type WriterProfileTab = (typeof WRITER_PROFILE_TABS)[number];

export function writerProfileTabParam(tab: WriterProfileTab): string {
  return tab.toLowerCase().replace(/\s+/g, "-");
}

// Anything unrecognised falls back to Articles rather than rendering an
// empty screen — a stale or hand-typed `?tab=` is not an error worth a 404.
export function resolveWriterProfileTab(value: string | undefined): WriterProfileTab {
  if (!value) return "Articles";
  const wanted = value.trim().toLowerCase();
  return WRITER_PROFILE_TABS.find((tab) => writerProfileTabParam(tab) === wanted) ?? "Articles";
}
