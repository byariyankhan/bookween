import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { PresenceHeartbeat } from "@/components/presence/presence-heartbeat";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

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
  description: "A place to write and read essays, ideas, and long-form thinking.",
  // Page-level metadata (profile, article) sets its own `openGraph` object
  // with real images — Next.js's metadata resolution replaces this whole
  // object rather than deep-merging into it, so this is just the fallback
  // for pages that don't override it.
  openGraph: {
    siteName: "bookween",
    type: "website",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <PresenceHeartbeat />
        {children}
      </body>
    </html>
  );
}
