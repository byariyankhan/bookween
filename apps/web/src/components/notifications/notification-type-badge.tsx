import type { NotificationType } from "@/lib/fixtures/notifications";
import { notificationIconBackground, NotificationSymbol, type NotificationIconKind } from "@/components/ui/notification-icons";

type NotificationTypeBadgeProps = {
  type: NotificationType;
  isUnread: boolean;
  size?: "default" | "compact";
};

const notificationKinds: Record<NotificationType, NotificationIconKind> = {
  follow: "follow",
  like: "like",
  comment: "comment",
  friend_request: "friend",
  friend_accept: "friend",
  verification_approved: "verified",
  verification_rejected: "warning",
  monetization_approved: "payout",
  monetization_rejected: "warning",
  report_resolved: "system",
  report_dismissed: "system",
  content_removed: "warning",
};

/**
 * One visual source of truth for follow, like, and comment notification badges.
 * Both the desktop popup and mobile notifications page render this component.
 */
export function NotificationTypeBadge({
  type,
  isUnread,
  size = "default",
}: NotificationTypeBadgeProps) {
  const sizeClassName =
    size === "compact"
      ? "size-[18px] text-xs"
      : isUnread
        ? "size-5 text-[14px] md:size-[22px] md:text-base"
        : "size-[18px] text-xs";
  const kind = notificationKinds[type];

  return (
    <span
      className={`absolute -bottom-0.5 -right-0.5 inline-flex items-center justify-center rounded-full text-white ${sizeClassName} ${notificationIconBackground[kind]}`}
      aria-label={`${type} notification`}
    >
      <NotificationSymbol kind={kind} className="size-[70%]" aria-hidden="true" />
    </span>
  );
}
