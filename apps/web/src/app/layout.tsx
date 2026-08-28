import type { Metadata } from "next";
import {
  jsonLdScript,
  organizationJsonLd,
  SITE_DESCRIPTION,
  webSiteJsonLd,
} from "@/lib/site-identity";
import { Inter, Noto_Sans_Bengali, Noto_Serif_Bengali, Source_Serif_4 } from "next/font/google";
import { AnalyticsGate } from "@/components/analytics/analytics-gate";
import { PresenceHeartbeat } from "@/components/presence/presence-heartbeat";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

// Inter has no Bengali glyphs at all, and its fallback chain
// (globals.css's `--font-sans`) didn't have anything that does either —
// Arial/Helvetica/sans-serif are all Latin-only too. With *nothing* in the
// declared stack covering Bengali, the browser falls through to whatever
// arbitrary system font Windows/etc. substitutes as a last resort, which
// can render at a wildly different apparent size than the same px value
// renders at in Inter (confirmed: a Bengali title was rendering many times
// larger than its own `text-[36px]`, overflowing the input box it was in).
// Giving Bengali script an explicit, properly-metriced web font fixes the
// size mismatch at the source, everywhere text mixes scripts — not just
// the one input where it was first noticed.
const notoSansBengali = Noto_Sans_Bengali({
  variable: "--font-bengali",
  subsets: ["bengali"],
});

// The reading face.
//
// Bookween exists to bring people back to long-form reading, and the single
// strongest typographic signal for "this is something to read, not an app
// screen" is a serif body. Every serious reading product makes this move.
//
// Source Serif 4 rather than a bookish revival: Adobe drew it FOR screens,
// it has real optical sizing and a true italic, and its proportions sit
// close enough to Inter that the two do not fight where they meet. It is
// warm without being quaint — this is a place for essays, not a pastiche of
// a printed book.
//
// Noto Serif Bengali comes with it because a Bengali article has to get the
// same treatment, not fall back to the sans while the English ones get the
// serif. Bengali has no serif/sans split the way Latin does, but Noto's
// serif cut carries the same slightly more formal, higher-contrast feel,
// and — the part that actually matters — it is metrically sane, which is
// what stopped Bengali titles rendering at wild sizes in the first place.
const sourceSerif = Source_Serif_4({
  variable: "--font-source-serif",
  subsets: ["latin"],
  display: "swap",
});

const notoSerifBengali = Noto_Serif_Bengali({
  variable: "--font-bengali-serif",
  subsets: ["bengali"],
  display: "swap",
});

// GA measurement IDs are meant to be public (they're visible in every page's
// source in any GA setup) — hardcoding it here avoids the NEXT_PUBLIC_ build-arg
// pitfall already hit once for NEXT_PUBLIC_SITE_URL (see AI_HANDOFF.md): those
// vars are inlined at `next build` time, so a plain runtime `.env` entry
// silently does nothing unless the Dockerfile's builder stage also passes it
// as a build ARG.
const GA_MEASUREMENT_ID = "G-Z0S52NYNBL";

// `||`, not `??` — an unset Docker build ARG (see Dockerfile) becomes an
// empty string, not `undefined`, and `??` doesn't fall through for that;
// `new URL("")` throws and takes the whole build down with it.
const metadataBase = new URL(
  process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
);

export const metadata: Metadata = {
  metadataBase,
  title: {
    default: "bookween",
    template: "%s - bookween",
  },
  description: SITE_DESCRIPTION,
  // Page-level metadata (profile, article) sets its own `openGraph` object
  // with real images — Next.js's metadata resolution replaces this whole
  // object rather than deep-merging into it, so this is just the fallback
  // for pages that don't override it (e.g. the homepage, settings, search).
  openGraph: {
    siteName: "bookween",
    type: "website",
    images: [{ url: "/bookween-og-image.png", width: 1200, height: 630 }],
  },
  icons: {
    // No /favicon.svg here on purpose. The generator's SVG is not a vector at
    // all — it wraps the SAME 1254x1254 PNG twice (a light and a dark copy
    // that are byte-identical), 2.4MB in total. Browsers that support SVG
    // icons prefer them, so declaring it would hand every visitor 2.4MB for a
    // tab icon, in exchange for a dark-mode switch that switches nothing. The
    // .ico and the 96x96 PNG cover every browser at 21KB combined.
    icon: [
      { url: "/favicon-96x96.png", sizes: "96x96", type: "image/png" },
      { url: "/web-app-manifest-192x192.png", sizes: "192x192", type: "image/png" },
      { url: "/web-app-manifest-512x512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  manifest: "/site.webmanifest",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${notoSansBengali.variable} ${sourceSerif.variable} ${notoSerifBengali.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {/* Who publishes here, stated once for the whole site. The About page
            says the same thing in prose for people (and for AI systems, which
            read prose); this is the machine-readable half, and it is what
            makes "publishing here is gated" visible to a search engine at
            all. @graph so the Organization and the WebSite are one document
            that other pages can reference by @id instead of repeating. */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: jsonLdScript({
              "@context": "https://schema.org",
              "@graph": [organizationJsonLd(), webSiteJsonLd()],
            }),
          }}
        />
        <PresenceHeartbeat />
        {/* GA loads on the public site only — never on /admin (dashboard
            traffic must not show up in Analytics; see AnalyticsGate). */}
        <AnalyticsGate gaId={GA_MEASUREMENT_ID} />
        {children}
      </body>
    </html>
  );
}
