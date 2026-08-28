"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { BellIcon } from "@/components/ui/icons";
import {
  type NotificationItem,
  type NotificationSection,
  notificationSectionLabels,
} from "@/lib/fixtures/notifications";
import { WriterBadge } from "@/components/verification/writer-badge";
import { authClient } from "@/lib/auth-client";
import {
  announceNavPopoverOpen,
  formatBadgeCount,
  isOtherNavPopoverEvent,
  NAV_POPOVER_OPEN_EVENT,
} from "@/lib/nav-popovers";
import { UserAvatar } from "@/components/ui/user-avatar";
import { NotificationTypeBadge } from "./notification-type-badge";

const tabs = [
  { id: "all", label: "All" },
  { id: "like", label: "Likes" },
  { id: "comment", label: "Comments" },
  { id: "follow", label: "Follows" },
] as const;

type NotificationTab = (typeof tabs)[number]["id"];

export const orderedSections: NotificationSection[] = ["today", "this-week", "earlier"];
// Stable reference (not a fresh `[]` per render) so deriving "notifications"
// from session presence below doesn't look like a new value to useMemo/deps
// on every render when logged out.
const EMPTY_NOTIFICATIONS: NotificationItem[] = [];

export function notificationHref(notification: NotificationItem) {
  if (
    notification.type === "report_resolved" ||
    notification.type === "report_dismissed" ||
    notification.type === "content_removed"
  ) {
    // Report/moderation outcomes open /reports — the notification row can
    // only fit a truncated line, and that page tells the full story: every
    // report the person filed with its status and outcome, plus any
    // moderation actions on their own content. (An earlier cut sent these
    // to the article or home, which read as a broken link when the article
    // was the thing that got removed — founder report.)
    return "/reports";
  }

  if (
    notification.type === "monetization_approved" ||
    notification.type === "monetization_rejected"
  ) {
    // /monetization routes by real status: approved → the earnings
    // dashboard; rejected → back through the apply/progress flow.
    return "/monetization";
  }

  if (notification.type === "verification_approved" || notification.type === "verification_rejected") {
    // Both real status routes already read live application state from
    // GET /api/verification/applications/me — see verify-author-pending.tsx
    // and account-rejected-popup.tsx.
    return notification.type === "verification_approved" ? "/account-update" : "/account-update/rejected";
  }

  if (
    notification.type === "follow" ||
    notification.type === "friend_request" ||
    notification.type === "friend_accept"
  ) {
    // `fromUser.username` carries the real internal profile code for real
    // notifications (see src/server/notifications.ts) — there's no
    // @handle/username concept, this is just the actor's auto-generated
    // profile code used in the `/id/{code}` real-profile route. A friend
    // request/accept has no dedicated inbox — the sender's profile (where
    // the real Accept/Decline action lives) is the correct destination.
    return `/id/${notification.fromUser.username}`;
  }

  if (notification.type === "comment") {
    return `/p/${notification.targetArticle?.id ?? "on-slow-reading"}#comments`;
  }

  return `/p/${notification.targetArticle?.id ?? "on-slow-reading"}`;
}

export function notificationText(notification: NotificationItem) {
  // Report/moderation outcomes render as from "Bookween" (see
  // src/server/notifications.ts) — commentPreview carries a short excerpt
  // of the reported/removed content so the reader knows which report or
  // post this outcome is about.
  if (notification.type === "report_resolved") {
    return `reviewed your report and removed the reported content${
      notification.commentPreview ? `: "${notification.commentPreview}"` : ""
    }`;
  }

  if (notification.type === "report_dismissed") {
    return `reviewed your report${
      notification.commentPreview ? ` about "${notification.commentPreview}"` : ""
    } and found no violation — no action was taken`;
  }

  if (notification.type === "content_removed") {
    return `removed your content for violating community guidelines${
      notification.commentPreview ? `: "${notification.commentPreview}"` : ""
    }`;
  }

  if (notification.type === "monetization_approved") {
    return "approved your monetization application";
  }

  if (notification.type === "monetization_rejected") {
    return "reviewed your monetization application";
  }

  if (notification.type === "verification_approved") {
    return "approved your verification application";
  }

  if (notification.type === "verification_rejected") {
    return "reviewed your verification application";
  }

  if (notification.type === "follow") {
    return "started following you";
  }

  if (notification.type === "friend_request") {
    return "sent you a friend request";
  }

  if (notification.type === "friend_accept") {
    return "accepted your friend request";
  }

  if (notification.type === "comment") {
    return `commented on your article: "${notification.commentPreview ?? ""}"`;
  }

  return `liked your article "${notification.targetArticle?.title ?? ""}"`;
}

// 05.04 sets the quoted subject — the article title, the comment, the
// excerpt of removed content — in accent semibold against the plain line
// (244:9). It is the part that says WHICH article this is about, and in a
// list of eight near-identical sentences it is the only word a reader
// actually scans for. Derived from the same string notificationText
// builds, so the two can never describe the event differently.
function NotificationBody({ notification }: { notification: NotificationItem }) {
  const text = notificationText(notification);
  const opening = text.indexOf('"');
  const closing = text.lastIndexOf('"');

  if (opening === -1 || closing <= opening) return <>{text}</>;

  return (
    <>
      {text.slice(0, opening)}
      <span className="font-semibold text-accent">{text.slice(opening, closing + 1)}</span>
      {text.slice(closing + 1)}
    </>
  );
}

export function NotificationRow({
  notification,
  isRead,
  onOpen,
  variant = "default",
}: {
  notification: NotificationItem;
  isRead: boolean;
  onOpen: (id: string) => void;
  variant?: "default" | "mobile";
}) {
  const isUnread = !isRead;
  // One size (243:29). It used to grow to 44px while unread and shrink to
  // 40px once read, so marking a page read visibly resized every avatar.
  const avatarClassName = "size-10 text-sm md:size-12 md:text-base";

  const avatar = (
    <span className="relative inline-flex shrink-0">
      <span
        className={`inline-flex items-center justify-center overflow-hidden rounded-full font-semibold text-text ${avatarClassName}`}
        style={notification.fromUser.image ? undefined : { backgroundColor: notification.fromUser.avatarColor }}
      >
        {notification.fromUser.image ? (
          // eslint-disable-next-line @next/next/no-img-element -- external R2 URL
          <img src={notification.fromUser.image} alt="" className="size-full object-cover" />
        ) : (
          notification.fromUser.initials
        )}
      </span>
      <NotificationTypeBadge
        type={notification.type}
        isUnread={isUnread}
        size={variant === "mobile" ? "compact" : "default"}
      />
    </span>
  );

  const textBlock = (
    <span className="min-w-0 flex-1">
      <span className="flex min-w-0 items-baseline gap-1.5">
        <span className="inline-flex min-w-0 items-center gap-1 truncate text-sm font-bold leading-5 text-text md:text-[17px] md:leading-6">
          <span className="truncate">{notification.fromUser.name}</span>
          <WriterBadge slug={notification.fromUser.badgeSlug} className="size-3.5" />
        </span>
        <span
          className={`shrink-0 text-xs leading-4 md:text-[15px] md:leading-5 ${
            isUnread ? "text-accent" : "text-text-muted"
          }`}
        >
          {notification.time}
        </span>
      </span>
      {/* Wraps rather than truncating: the frame gives the line the full
          row width, and a Bengali article title is long enough that an
          ellipsis at 300px cuts it before it has said anything. */}
      <span
        className={`mt-1 block text-[13px] leading-[18px] md:mt-1.5 md:text-[15px] md:leading-[21px] ${
          isUnread ? "text-body" : "text-text-muted"
        }`}
      >
        <NotificationBody notification={notification} />
      </span>
    </span>
  );

  // A friend request is the one notification type with a real, inline
  // action a person expects to take right from the notification itself
  // (Confirm/Cancel) rather than only ever following the row's link to the
  // sender's profile to act there — see FriendRequestActions below.
  //
  // Only while the request is *actually still pending* per the server's
  // live check (`friendRequestPending`, recomputed on every fetch — see
  // src/server/notifications.ts). The notification itself is a permanent
  // historical record; once the request has been accepted, declined, or
  // superseded, the buttons must not render — a stale Cancel would
  // otherwise delete a friendship that has since become real.
  if (notification.type === "friend_request" && notification.friendRequestPending) {
    return (
      <div
        className={`flex w-full items-start gap-3 px-4 py-3 text-left transition-colors md:gap-[22px] md:px-10 md:py-4 ${
          isUnread ? "bg-accent/4" : "bg-transparent"
        }`}
      >
        {avatar}
        <div className="min-w-0 flex-1">
          <Link
            href={notificationHref(notification)}
            className="block rounded-control focus-visible:ring-2 focus-visible:ring-accent"
            onClick={() => onOpen(notification.id)}
          >
            {textBlock}
          </Link>
          {/* Mutual friends (Figma 04.06.02): who you both already know is
              the thing that decides a request, so it sits with the
              buttons rather than on a profile the reader has to open. */}
          {(notification.mutualCount ?? 0) > 0 && (
            <p className="mt-1.5 flex items-center gap-2">
              <span className="flex" aria-hidden="true">
                {(notification.mutualPreviews ?? []).map((mutual, index) => (
                  <UserAvatar
                    key={mutual.id}
                    name={mutual.name}
                    image={mutual.image}
                    className={`size-5 border-[1.5px] border-canvas text-[8px] ${
                      index > 0 ? "-ml-2" : ""
                    }`}
                  />
                ))}
              </span>
              <span className="text-xs font-semibold text-text-muted">
                {notification.mutualCount} mutual friend
                {notification.mutualCount === 1 ? "" : "s"}
              </span>
            </p>
          )}
          <FriendRequestActions
            requesterId={notification.fromUser.id}
            onResolved={() => onOpen(notification.id)}
          />
        </div>
        {isUnread && (
          <span className="mt-1.5 size-2 shrink-0 rounded-full bg-accent" aria-hidden="true" />
        )}
      </div>
    );
  }

  const rowClassName = isUnread
    ? "h-[76px] bg-accent/4 md:h-[82px]"
    : variant === "mobile"
      ? "h-[76px] bg-transparent"
      : "h-[72px] bg-transparent md:h-[82px]";

  return (
    <Link
      href={notificationHref(notification)}
      className={`flex w-full items-center gap-3 px-4 text-left transition-colors hover:bg-text/3 focus-visible:ring-2 focus-visible:ring-accent md:gap-[22px] md:px-10 ${rowClassName}`}
      onClick={() => onOpen(notification.id)}
    >
      {avatar}
      {textBlock}
      {isUnread && (
        <span className="size-2 shrink-0 rounded-full bg-accent" aria-hidden="true" />
      )}
    </Link>
  );
}

// Real actions, backed by the same POST/DELETE /api/friends/[userId] the
// profile's own FriendButton uses — confirming or canceling here is the
// exact same server-side transition, not a notification-local fake state.
// Cancel uses `?pendingOnly=1`, so it can only ever decline a request
// that's genuinely still pending — if the request resolved since this
// panel loaded (accepted in another tab, on the profile page, etc.), the
// server declines nothing and reports the real current state instead.
function FriendRequestActions({
  requesterId,
  onResolved,
}: {
  requesterId: string;
  onResolved: () => void;
}) {
  const [outcome, setOutcome] = useState<"confirmed" | "canceled" | "already-friends" | null>(null);
  const [isActing, setIsActing] = useState(false);

  async function confirm() {
    if (isActing) return;
    setIsActing(true);
    const response = await fetch(`/api/friends/${requesterId}`, { method: "POST" });
    setIsActing(false);
    if (!response.ok) return;
    setOutcome("confirmed");
    onResolved();
  }

  async function cancel() {
    if (isActing) return;
    setIsActing(true);
    const response = await fetch(`/api/friends/${requesterId}?pendingOnly=1`, { method: "DELETE" });
    setIsActing(false);
    if (!response.ok) return;
    const body = (await response.json()) as { status: string };
    // The pending row was already gone — most likely this request got
    // accepted elsewhere while the panel sat open. Show what actually
    // happened rather than a false "canceled".
    setOutcome(body.status === "friends" ? "already-friends" : "canceled");
    onResolved();
  }

  if (outcome) {
    return (
      <p className="mt-2 text-xs text-text-muted">
        {outcome === "confirmed"
          ? "Friend request confirmed."
          : outcome === "already-friends"
            ? "You're already friends."
            : "Request canceled."}
      </p>
    );
  }

  return (
    <div className="mt-2 flex gap-2" onClick={(event) => event.stopPropagation()}>
      <button
        type="button"
        disabled={isActing}
        onClick={() => void confirm()}
        className="btn-primary h-7 rounded-pill px-3 text-[11px] font-semibold text-accent-contrast transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-60"
      >
        Confirm
      </button>
      <button
        type="button"
        disabled={isActing}
        onClick={() => void cancel()}
        className="h-7 rounded-pill border border-text-muted/30 px-3 text-[11px] font-semibold text-text transition-colors hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-60"
      >
        Cancel
      </button>
    </div>
  );
}

export function NotificationsSystem() {
  const router = useRouter();
  const { data: session } = authClient.useSession();
  const [fetchedNotifications, setFetchedNotifications] = useState<NotificationItem[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<NotificationTab>("all");
  // Derived, not stored — a logged-out visitor never has anything fetched to
  // show in the first place, so there's no separate "clear on logout" state
  // to manage (and nothing to reset via an effect).
  const notifications = session ? fetchedNotifications : EMPTY_NOTIFICATIONS;

  useEffect(() => {
    if (!session) return;

    let cancelled = false;
    fetch("/api/notifications")
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { notifications: NotificationItem[] } | null) => {
        if (!cancelled && data) setFetchedNotifications(data.notifications);
      });

    return () => {
      cancelled = true;
    };
  }, [session]);

  const unreadCount = notifications.filter((notification) => !notification.isRead).length;

  const visibleNotifications = useMemo(() => {
    if (activeTab === "all") {
      return notifications;
    }

    return notifications.filter((notification) => notification.type === activeTab);
  }, [activeTab, notifications]);

  const groupedNotifications = useMemo(
    () =>
      orderedSections
        .map((section) => ({
          section,
          items: visibleNotifications.filter(
            (notification) => notification.section === section,
          ),
        }))
        .filter((group) => group.items.length > 0),
    [visibleNotifications],
  );

  useEffect(() => {
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    }

    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, []);

  useEffect(() => {
    function handleNavPopoverOpen(event: Event) {
      if (isOtherNavPopoverEvent(event, "notifications")) {
        setIsOpen(false);
      }
    }

    window.addEventListener(NAV_POPOVER_OPEN_EVENT, handleNavPopoverOpen);
    return () =>
      window.removeEventListener(NAV_POPOVER_OPEN_EVENT, handleNavPopoverOpen);
  }, []);

  function toggleOpen() {
    // Mobile uses its dedicated full-page notifications route. The desktop
    // navbar retains this component's compact dropdown.
    if (window.matchMedia("(max-width: 767px)").matches) {
      router.push("/notifications");
      return;
    }

    if (!isOpen) {
      announceNavPopoverOpen("notifications");
    }

    setIsOpen((current) => !current);
  }

  function markAllRead() {
    setFetchedNotifications((current) => current.map((notification) => ({ ...notification, isRead: true })));
    void fetch("/api/notifications/read-all", { method: "POST" });
  }

  function openNotification(id: string) {
    setFetchedNotifications((current) =>
      current.map((notification) =>
        notification.id === id ? { ...notification, isRead: true } : notification,
      ),
    );
    setIsOpen(false);
    void fetch(`/api/notifications/${id}/read`, { method: "POST" });
  }

  return (
    <div className="relative">
      <button
        type="button"
        aria-label="Notifications"
        aria-expanded={isOpen}
        className="relative inline-flex size-11 items-center justify-center rounded-control text-text transition-colors hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-accent"
        onClick={toggleOpen}
      >
        <BellIcon className="size-[18px]" aria-hidden="true" />
        {unreadCount > 0 && (
          <span // Red is DANGER on this site, never "look at me". A red count badge is
          // the exact attention mechanic Bookween exists to be an alternative to,
          // and it was the loudest thing on the phone screen. The brand green
          // still tells you there is something unread, without the jolt.
          className="absolute right-1.5 top-1.5 flex size-4 items-center justify-center rounded-full bg-accent-bright text-[10px] font-bold leading-none text-canvas">
            {formatBadgeCount(unreadCount)}
          </span>
        )}
        <span className="sr-only" aria-live="polite">
          {unreadCount > 0
            ? `${unreadCount} unread notifications`
            : "No unread notifications"}
        </span>
      </button>

      {isOpen && (
        <>
          <button
            type="button"
            aria-label="Close notifications"
            className="fixed inset-0 z-overlay cursor-default bg-black/25"
            onClick={() => setIsOpen(false)}
          />

          <section
            aria-label="Notifications"
            className="fixed inset-0 z-[80] md:absolute md:bottom-auto md:left-auto md:right-0 md:top-[calc(100%+14px)] md:h-auto md:max-h-[min(920px,calc(100dvh-var(--size-nav-height)-20px))] md:w-[820px] md:max-w-[calc(100vw-2rem)]"
          >
            <span className="absolute -top-2 right-[14px] hidden size-0 border-x-8 border-b-8 border-x-transparent border-b-popup md:block" />
            <div className="flex h-full min-h-0 w-full flex-col overflow-hidden bg-popup shadow-[0_8px_32px_rgb(0_0_0/0.5)] md:rounded-card">
              <header className="px-5 pb-2 pt-[18px] md:px-10 md:pb-4 md:pt-8">
                <div className="flex items-center justify-between gap-4">
                  <h2 className="text-[22px] font-bold leading-7 text-text md:text-[32px] md:leading-none">
                    Notifications
                  </h2>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      className="text-[11px] font-medium text-accent transition-colors hover:text-accent-hover focus-visible:ring-2 focus-visible:ring-accent md:text-[15px]"
                      onClick={markAllRead}
                    >
                      Mark all read
                    </button>
                    <button
                      type="button"
                      aria-label="Close notifications"
                      className="flex size-7 items-center justify-center rounded-full text-base leading-none text-text-muted transition-colors hover:bg-text/10 hover:text-text focus-visible:ring-2 focus-visible:ring-accent md:hidden"
                      onClick={() => setIsOpen(false)}
                    >
                      <span aria-hidden="true">x</span>
                    </button>
                  </div>
                </div>

                <div className="mt-[14px] flex gap-1.5 md:mt-7 md:gap-2.5">
                  {tabs.map((tab) => {
                    const isActive = tab.id === activeTab;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        className={`h-7 rounded-control px-2.5 text-xs transition-colors focus-visible:ring-2 focus-visible:ring-accent md:h-11 md:px-5 md:text-[15px] ${
                          isActive
                            ? "bg-accent/12 font-semibold text-accent"
                            : "font-medium text-text-muted hover:text-text"
                        }`}
                        onClick={() => setActiveTab(tab.id)}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>
              </header>

              <div className="min-h-0 flex-1 overflow-y-auto pb-3">
                {groupedNotifications.length > 0 ? (
                  groupedNotifications.map((group) => (
                    <section key={group.section}>
                      <h3 className="px-5 pb-2 pt-2 text-xs font-semibold text-text-muted md:px-10 md:pb-3 md:pt-6 md:text-[15px]">
                        {notificationSectionLabels[group.section]}
                      </h3>
                      {group.items.map((notification) => (
                        <NotificationRow
                          key={notification.id}
                          notification={notification}
                          isRead={notification.isRead}
                          onOpen={openNotification}
                        />
                      ))}
                    </section>
                  ))
                ) : (
                  <div className="flex h-full items-center justify-center px-5 text-center text-sm text-text-muted">
                    No notifications yet
                  </div>
                )}
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
