import type { NotificationType } from "@/lib/fixtures/notifications";

type NotificationTypeBadgeProps = {
  type: NotificationType;
  isUnread: boolean;
  size?: "default" | "compact";
};

function HeartBadgeIcon() {
  return (
    <svg aria-hidden="true" className="size-2.5" viewBox="0 0 12 11" fill="currentColor">
      <path d="M6 10.4 1.1 5.6A3.2 3.2 0 0 1 .2 3.3 3 3 0 0 1 3.1.4 3.1 3.1 0 0 1 6 2.1 3.1 3.1 0 0 1 8.9.4a3 3 0 0 1 2.9 2.9 3.2 3.2 0 0 1-.9 2.3L6 10.4Z" />
    </svg>
  );
}

function CommentBadgeIcon() {
  return (
    <svg
      aria-hidden="true"
      className="size-2.5"
      viewBox="0 0 12 12"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={1.8}
    >
      <path d="m3 9 1.2-3.1L8.8 1.3a1.2 1.2 0 0 1 1.7 1.7L5.9 7.6 3 9Z" />
      <path d="m7.8 2.3 1.9 1.9" />
    </svg>
  );
}

const notificationBadgeStyles: Record<NotificationType, string> = {
  follow: "bg-accent",
  like: "bg-[#DC3C3C]",
  comment: "bg-gold",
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
        ? "size-5 text-[14px]"
        : "size-[18px] text-xs";

  return (
    <span
      className={`absolute -bottom-0.5 -right-0.5 inline-flex items-center justify-center rounded-full font-bold leading-none text-text ${sizeClassName} ${notificationBadgeStyles[type]}`}
      aria-label={`${type} notification`}
    >
      {type === "follow" && <span aria-hidden="true">+</span>}
      {type === "like" && <HeartBadgeIcon />}
      {type === "comment" && <CommentBadgeIcon />}
    </span>
  );
}
