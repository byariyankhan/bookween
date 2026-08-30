import Link from "next/link";
import type { Metadata } from "next";
import { Navbar } from "@/components/navigation/navbar";

// Until now a missing article, profile, category or topic fell through to
// Next's own default 404 — a white page reading "404 | This page could not
// be found" on a site that is otherwise near-black. Deliberately plain: it
// uses the app's tokens and the real Navbar and invents nothing, because
// 13.04 (Content Not Found) is a frame the founder has drawn and has not
// asked to have built yet. Replace this with that frame when he does.
export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <div className="min-h-screen bg-canvas">
      <Navbar />
      <main className="mx-auto flex w-full max-w-[560px] flex-col items-start px-4 pb-24 pt-16 md:pt-24">
        <p className="text-xs font-semibold uppercase tracking-wide text-accent">404</p>
        <h1 className="mt-2 text-[24px] font-bold leading-snug text-text md:text-[30px]">
          This page isn&rsquo;t here
        </h1>
        <p className="mt-3 text-sm leading-6 text-text-secondary">
          The link may be broken, or whatever was here has since been removed by its writer.
        </p>
        <Link
          href="/"
          className="mt-7 inline-flex h-11 items-center justify-center rounded-control bg-accent px-5 text-sm font-semibold text-accent-contrast transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent"
        >
          Back to reading
        </Link>
      </main>
    </div>
  );
}
