import type { NotificationType } from "@/lib/fixtures/notifications";

// Which notifications an account may switch off, and what each is called
// on 11.08.
//
// The list is deliberately shorter than the full `NotificationType` union.
// Everything here is somebody else being sociable at you; what is missing
// is everything that is a DECISION about your account — a verification
// approved or rejected, a report outcome, content removed, a monetization
// decision. Those are consequences you have to be told about, and a switch
// that hides them would be a switch for losing your own bad news.
export const MUTABLE_NOTIFICATION_TYPES = [
  "follow",
  "like",
  "comment",
  "friend_request",
  "friend_accept",
] as const satisfies readonly NotificationType[];

export type MutableNotificationType = (typeof MUTABLE_NOTIFICATION_TYPES)[number];

export const NOTIFICATION_PREF_LABELS: Record<
  MutableNotificationType,
  { title: string; body: string }
> = {
  follow: { title: "New followers", body: "When someone starts following you." },
  like: { title: "Likes", body: "When someone likes your article or a comment you wrote." },
  comment: { title: "Comments and replies", body: "When someone comments on your article or replies to you." },
  friend_request: { title: "Friend requests", body: "When a reader asks to connect." },
  friend_accept: { title: "Accepted requests", body: "When someone accepts your friend request." },
};

export function isMutableNotificationType(value: unknown): value is MutableNotificationType {
  return (MUTABLE_NOTIFICATION_TYPES as readonly string[]).includes(value as string);
}

// Only known, mutable types survive. An unknown string in the stored array
// (a type that was renamed or removed) is dropped rather than kept, so the
// column cannot silently accumulate values nothing reads.
export function normalizeMutedTypes(values: unknown): MutableNotificationType[] {
  if (!Array.isArray(values)) return [];
  return MUTABLE_NOTIFICATION_TYPES.filter((type) => values.includes(type));
}
