// Client-safe types only. This used to be lib/fixtures/notifications.ts and also
// carried a hand-written sample dataset; the real screens have rendered
// real rows for weeks, so the sample is gone and only the shape remains.

export type NotificationType =
  | "follow"
  | "like"
  | "comment"
  | "friend_request"
  | "friend_accept"
  | "verification_approved"
  | "verification_rejected"
  | "monetization_approved"
  | "monetization_rejected"
  | "report_resolved"
  | "report_dismissed"
  | "content_removed";
export type NotificationSection = "today" | "this-week" | "earlier";

export type NotificationItem = {
  id: string;
  type: NotificationType;
  fromUser: {
    id: string;
    username: string;
    name: string;
    initials: string;
    avatarColor: string;
    image?: string | null;
    badgeSlug?: string | null;
  };
  targetArticle: {
    id: string;
    title: string;
  } | null;
  commentPreview: string | null;
  /**
   * ISO 8601 instant the notification was written.
   *
   * `time` and `section` are the web's own English rendering of this, computed
   * when the response is built — so a cached list re-opened the next morning
   * still says "2d" and still files the row under "this-week". Format from
   * this field, and sort and expire a cache by it.
   */
  createdAt: string;
  time: string;
  isRead: boolean;
  section: NotificationSection;
  // Only set on `friend_request` notifications: the *current, live*
  // relationship between the recipient and the sender, recomputed by the
  // server every fetch (src/server/notifications.ts). A notification is a
  // historical record — the request it announced may have been accepted,
  // declined, or superseded since — so the inline Confirm/Cancel buttons
  // must key off this live value, never off the notification's existence.
  friendRequestPending?: boolean;
  // Also friend_request only, and only while it is still pending: the
  // mutual friends the two share (Figma 04.06.02). Real, computed from
  // accepted friendships on both sides — never a stand-in number.
  mutualCount?: number;
  mutualPreviews?: { id: string; name: string; image: string | null }[];
};

export const notificationSectionLabels: Record<NotificationSection, string> = {
  today: "Today",
  "this-week": "This Week",
  earlier: "Earlier",
};
