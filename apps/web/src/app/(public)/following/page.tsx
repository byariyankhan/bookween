import type { Metadata } from "next";
import { MobileFollowingFeed } from "@/components/following/mobile-following-feed";

export const metadata: Metadata = {
  title: "Following",
  description: "Writers you follow on bookween.",
};

export default function FollowingPage() {
  return <MobileFollowingFeed />;
}
