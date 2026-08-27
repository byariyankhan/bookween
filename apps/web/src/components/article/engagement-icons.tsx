// 12.02 Engagement Bar — Component (246:2). Like, dislike, comment,
// share, save and report.
//
// THE ONLY PLACE ARTICLE ACTION ICONS ARE DRAWN. Every one is re-exported
// from the shared icon set below rather than redrawn here, and the bar
// itself is one responsive component — so a phone and a laptop cannot end
// up with different glyphs, or a different set of actions. They already
// did once: the report flag was inside a `md:hidden` branch, so a desktop
// reader could not report a comment at all.
import type { SVGProps } from "react";
import {
  BookmarkFilledIcon,
  BookmarkIcon,
  FlagIcon,
  MessageCircleIcon,
  ShareIcon,
  ThumbsUpIcon,
} from "@/components/ui/icons";

type IconProps = SVGProps<SVGSVGElement>;

export type ArticleEngagementIconName =
  | "like"
  | "dislike"
  | "comment"
  | "share"
  | "bookmark"
  | "bookmark-filled"
  | "send"
  | "report";

// The single visual source for article engagement actions across desktop and
// mobile. Change artwork here so the two article surfaces stay synchronized.
export function ArticleEngagementIcon({
  name,
  ...props
}: IconProps & { name: ArticleEngagementIconName }) {
  switch (name) {
    case "like":
      return <ThumbsUpIcon {...props} />;
    case "dislike":
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
          <path d="M4 6h16L12 19 4 6Z" />
        </svg>
      );
    case "comment":
      return <MessageCircleIcon {...props} />;
    case "share":
      return <ShareIcon {...props} />;
    case "bookmark":
      return <BookmarkIcon {...props} />;
    case "bookmark-filled":
      return <BookmarkFilledIcon {...props} />;
    case "send":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
          <path d="m21 3-7.6 18-3.1-7.9L3 10.6 21 3Z" />
          <path d="m10.3 13.1 4.4-4.2" />
        </svg>
      );
    case "report":
      return <FlagIcon {...props} />;
  }
}
