export const NAV_POPOVER_OPEN_EVENT = "bookween:nav-popover-open";

export type NavPopoverId = "messages" | "notifications" | "bookmarks" | "profile";

export function announceNavPopoverOpen(id: NavPopoverId) {
  window.dispatchEvent(
    new CustomEvent<NavPopoverId>(NAV_POPOVER_OPEN_EVENT, { detail: id }),
  );
}

export function isOtherNavPopoverEvent(event: Event, currentId: NavPopoverId) {
  return (event as CustomEvent<NavPopoverId>).detail !== currentId;
}

// Lets a page (e.g. a profile's Message button) open a real conversation in
// the navbar's `MessagesSystem` popup — which already has a full working
// chat UI on both desktop and mobile — instead of navigating to a URL. The
// popup is mounted once in the navbar and persists across page navigations,
// so this is a plain window event rather than React state passed down.
export const OPEN_CONVERSATION_EVENT = "bookween:open-conversation";

export type OpenConversationDetail = {
  conversationId: string;
  otherUserId: string;
  name: string;
  initials: string;
  color: string;
  image: string | null;
  profileHref: string | null;
};

export function requestOpenConversation(detail: OpenConversationDetail) {
  window.dispatchEvent(
    new CustomEvent<OpenConversationDetail>(OPEN_CONVERSATION_EVENT, { detail }),
  );
}

// Shared by the Messages envelope and Notifications bell badges — a real
// count past a couple digits doesn't fit a 16px circle, so it's capped the
// same way most apps cap this (Slack, Twitter, etc.) rather than letting
// the badge grow or the number get clipped.
export function formatBadgeCount(count: number): string {
  return count > 99 ? "99+" : String(count);
}
