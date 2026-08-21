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
