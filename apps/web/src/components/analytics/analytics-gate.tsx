"use client";

import { GoogleAnalytics } from "@next/third-parties/google";
import { usePathname } from "next/navigation";
import { GaPageviewTracker } from "@/components/analytics/ga-pageview-tracker";

// Google Analytics is for the public site only. The admin dashboard must not
// appear in GA at all (founder's rule) — so on any /admin path the GA script
// is simply never loaded, rather than filtered after the fact. On the
// dashboard host every page route IS /admin/* (proxy.ts redirects everything
// else there), so this one path check covers the whole dashboard host too.
// There are no client-side <Link> navigations between /admin and the public
// site (admin's public links are plain <a target="_blank">), so the script
// can't sneak in via a soft navigation either.
export function AnalyticsGate({ gaId }: { gaId: string }) {
  const pathname = usePathname();
  if (pathname.startsWith("/admin")) {
    return null;
  }

  return (
    <>
      <GaPageviewTracker />
      <GoogleAnalytics gaId={gaId} />
    </>
  );
}
