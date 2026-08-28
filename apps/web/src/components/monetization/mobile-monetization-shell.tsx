"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeftIcon } from "@/components/ui/icons";
import { Navbar } from "@/components/navigation/navbar";
import { useMountedSession } from "@/lib/use-mounted-session";

// The shared chrome for every monetization screen, both viewports (the
// desktop layout follows the Figma desktop-monetization frames: the
// standard navbar with a centered 800px column and a 32px page title —
// the mobile compact back-header stays exactly as it was below md).
export function MobileMonetizationShell({
  children,
  backHref,
  status,
  title = "Monetization",
  className = "",
}: {
  children: ReactNode;
  backHref: string;
  status?: string;
  title?: string;
  className?: string;
}) {
  const router = useRouter();
  const { data: session, isPending } = useMountedSession();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    if (!isPending && !session) router.replace("/login");
  }, [isPending, router, session]);

  if (isPending || !session) return <main className="mobile-page-no-nav-offset min-h-screen bg-canvas" />;

  return (
    <main className={`mobile-page-no-nav-offset min-h-screen bg-canvas text-text ${className}`}>
      <div className="hidden md:block">
        <Navbar />
      </div>

      <header className="flex h-14 items-center border-b border-border bg-chrome px-4 md:hidden">
        <button
          type="button"
          aria-label="Back to monetization"
          onClick={() => router.push(backHref)}
          className="tap-target -ml-1 flex size-8 items-center justify-center text-text focus-visible:ring-2 focus-visible:ring-accent"
        >
          <ArrowLeftIcon className="size-6" aria-hidden="true" />
        </button>
        <h1 className="ml-2 flex-1 text-[17px] font-semibold">{title}</h1>
        {status && <span className="rounded-card bg-accent/[0.12] px-2 py-1 text-[11px] font-medium text-text-muted">{status}</span>}
      </header>

      <div className="mx-auto w-full md:max-w-[800px] md:px-6 md:pb-16 md:pt-10">
        <div className="hidden items-center gap-4 pb-8 md:flex">
          <h1 className="text-[32px] font-bold leading-tight">{title}</h1>
          {status && (
            <span className="rounded-pill border border-accent bg-accent/[0.13] px-3 py-1.5 text-xs font-semibold uppercase text-accent">
              {status}
            </span>
          )}
        </div>
        {children}
      </div>
    </main>
  );
}
