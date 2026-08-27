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

export const notifications: NotificationItem[] = [
  {
    id: "sarah-followed",
    type: "follow",
    fromUser: {
      id: "sarah-ahmed",
      username: "sarahwrites",
      name: "Sarah Ahmed",
      initials: "SA",
      avatarColor: "#8C50A0",
    },
    targetArticle: null,
    commentPreview: null,
    time: "2m",
    isRead: false,
    section: "today",
  },
  {
    id: "tanvir-liked-letter-writing",
    type: "like",
    fromUser: {
      id: "tanvir-rahman",
      username: "tanvirrahman",
      name: "Tanvir Rahman",
      initials: "TR",
      avatarColor: "#28648C",
    },
    targetArticle: {
      id: "on-slow-reading",
      title: "The Lost Art of Letter Writing",
    },
    commentPreview: null,
    time: "15m",
    isRead: false,
    section: "today",
  },
  {
    id: "nusrat-commented",
    type: "comment",
    fromUser: {
      id: "nusrat-jahan",
      username: "nusratnotes",
      name: "Nusrat Jahan",
      initials: "NJ",
      avatarColor: "#B43C50",
    },
    targetArticle: {
      id: "on-slow-reading",
      title: "The Art of Slow Reading",
    },
    commentPreview: "Beautifully written piece...",
    time: "1h",
    isRead: false,
    section: "today",
  },
  {
    id: "arif-followed",
    type: "follow",
    fromUser: {
      id: "arif-karim",
      username: "arifreads",
      name: "Arif Karim",
      initials: "AK",
      avatarColor: "#503C8C",
    },
    targetArticle: null,
    commentPreview: null,
    time: "3h",
    isRead: true,
    section: "today",
  },
  {
    id: "fahmida-liked-lines",
    type: "like",
    fromUser: {
      id: "fahmida-nabi",
      username: "fahmidanabi",
      name: "Fahmida Nabi",
      initials: "FN",
      avatarColor: "#3C825A",
    },
    targetArticle: {
      id: "on-slow-reading",
      title: "Reading Between the Lines",
    },
    commentPreview: null,
    time: "5h",
    isRead: true,
    section: "today",
  },
  {
    id: "bookish-liked-vulnerability",
    type: "like",
    fromUser: {
      id: "bookish-minds",
      username: "bookishminds",
      name: "Bookish Minds",
      initials: "BM",
      avatarColor: "#64284F",
    },
    targetArticle: {
      id: "on-slow-reading",
      title: "On Vulnerability in Non-Fiction",
    },
    commentPreview: null,
    time: "2d",
    isRead: true,
    section: "this-week",
  },
  {
    id: "essay-commented-feature",
    type: "comment",
    fromUser: {
      id: "essay-weekly",
      username: "essayweekly",
      name: "Essay Weekly",
      initials: "EW",
      avatarColor: "#146450",
    },
    targetArticle: {
      id: "on-slow-reading",
      title: "The Art of Slow Reading",
    },
    commentPreview: "We'd love to feature this in our next issue",
    time: "3d",
    isRead: true,
    section: "this-week",
  },
];
