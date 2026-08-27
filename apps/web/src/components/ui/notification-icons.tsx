// 12.03 Notification Icons — Asset Set (335:5).
//
// The single source for every notification badge: the glyph, the colour
// behind it, and the 40px surface they sit on. `NotificationTypeBadge`
// maps a notification type onto one of these, and BOTH the navbar popup
// and the full /notifications page render through it — so changing an
// icon here changes it in both, which is the whole point of the set.
//
// Kinds beyond the five the app writes today (payout, published,
// verified, tip, milestone) are defined and unused on purpose: the type
// they would belong to has to be added to the server union first, and
// having the artwork ready is what stops a new type being given a
// one-off icon in whichever screen needed it.
import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement>;

export type NotificationIconKind =
  | "like"
  | "comment"
  | "follow"
  | "friend"
  | "payout"
  | "published"
  | "verified"
  | "system"
  | "tip"
  | "milestone"
  | "warning";

export const notificationIconBackground: Record<NotificationIconKind, string> = {
  like: "bg-[#147c69]",
  comment: "bg-[#2563eb]",
  follow: "bg-[#7135dc]",
  friend: "bg-[#5b47c9]",
  payout: "bg-[#008d70]",
  published: "bg-[#eb5d09]",
  verified: "bg-[#0aa890]",
  system: "bg-[#126f68]",
  tip: "bg-[#ed8b00]",
  milestone: "bg-[#df237c]",
  warning: "bg-[#e42c2c]",
};

function iconProps(props: IconProps) {
  return {
    xmlns: "http://www.w3.org/2000/svg",
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    ...props,
  };
}

/** Shared notification symbol set used across desktop and mobile surfaces. */
export function NotificationSymbol({ kind, ...props }: IconProps & { kind: NotificationIconKind }) {
  switch (kind) {
    case "like":
      return <svg {...iconProps(props)} fill="currentColor" stroke="none"><path d="M8.2 21H5.5A2.5 2.5 0 0 1 3 18.5v-6A2.5 2.5 0 0 1 5.5 10h2.7v11ZM8.2 10l3.1-6.3a1.8 1.8 0 0 1 3.4.8V10h3.8a2.5 2.5 0 0 1 2.4 3.2l-1.8 6A2.5 2.5 0 0 1 16.7 21H8.2V10Z" /></svg>;
    case "comment":
      return <svg {...iconProps(props)}><path d="M20.5 11.1a8.3 8.3 0 0 1-9.2 8.2 8.9 8.9 0 0 1-3.3-.8L3.5 20l1.2-4a8.2 8.2 0 1 1 15.8-4.9Z" /></svg>;
    case "follow":
      return <svg {...iconProps(props)}><circle cx="9" cy="7" r="3" /><path d="M3.8 19a5.2 5.2 0 0 1 10.4 0M18 8v6M15 11h6" /></svg>;
    case "friend":
      return <svg {...iconProps(props)}><circle cx="8" cy="7" r="3" /><path d="M2.5 19a5.5 5.5 0 0 1 11 0" /><circle cx="17" cy="8" r="2.4" /><path d="M14.2 19a4.2 4.2 0 0 1 7.2-3" /></svg>;
    case "payout":
      return <svg {...iconProps(props)}><path d="M12 3v18M16 7.3c-.8-.8-2-1.3-3.7-1.3-2.3 0-3.8 1.1-3.8 2.8 0 4.1 7.5 1.8 7.5 6.2 0 1.9-1.6 3.1-4 3.1-1.8 0-3.3-.6-4.2-1.7" /></svg>;
    case "published":
      return <svg {...iconProps(props)}><path d="M12 6.2c-1.7-1.3-4.1-2-6.6-2A1.4 1.4 0 0 0 4 5.6v11.6c0 .5.4.8.9.8 2.4-.2 4.7.4 6.2 1.7M12 6.2c1.7-1.3 4.1-2 6.6-2a1.4 1.4 0 0 1 1.4 1.4v11.6c0 .5-.4.8-.9.8-2.4-.2-4.7.4-6.2 1.7M12 6.2v13.6" /></svg>;
    case "verified":
      return <svg {...iconProps(props)}><path d="m12 3 6 2.6v4.1c0 4.4-2.5 7.9-6 9.3-3.5-1.4-6-4.9-6-9.3V5.6L12 3Z" /><path d="m9.2 11.2 1.9 1.9 3.7-3.8" /></svg>;
    case "system":
      return <svg {...iconProps(props)}><path d="M17.5 10a5.5 5.5 0 0 0-11 0v4L4.5 17h15l-2-3v-4ZM9.5 20h5" /></svg>;
    case "tip":
      return <svg {...iconProps(props)}><path d="M4.5 10.5h15v9h-15v-9ZM12 10.5V19.5M4.5 14.5h15M12 10.5H8.2a2.2 2.2 0 1 1 2.2-2.2v2.2Zm0 0h3.8a2.2 2.2 0 1 0-2.2-2.2v2.2Z" /></svg>;
    case "milestone":
      return <svg {...iconProps(props)}><circle cx="12" cy="9" r="4" /><path d="m8.5 12-1 8 4.5-2.2 4.5 2.2-1-8" /></svg>;
    case "warning":
      return <svg {...iconProps(props)}><path d="m12 3 9 16H3l9-16Z" /><path d="M12 9v4M12 16h.01" /></svg>;
  }
}

export function NotificationIconBadge({
  kind,
  className = "",
  iconClassName = "",
}: {
  kind: NotificationIconKind;
  className?: string;
  iconClassName?: string;
}) {
  return (
    <span className={`inline-flex size-10 items-center justify-center rounded-full text-white ${notificationIconBackground[kind]} ${className}`}>
      <NotificationSymbol kind={kind} className={`size-5 ${iconClassName}`} aria-hidden="true" />
    </span>
  );
}
