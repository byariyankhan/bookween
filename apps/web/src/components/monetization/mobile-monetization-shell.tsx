"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeftIcon } from "@/components/ui/icons";
import { useMountedSession } from "@/lib/use-mounted-session";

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

  if (isPending || !session) return <main className="mobile-page-no-nav-offset min-h-screen bg-canvas md:hidden" />;

  return (
    <main className={`mobile-page-no-nav-offset min-h-screen bg-canvas text-text md:hidden ${className}`}>
      <header className="flex h-14 items-center border-b border-border bg-chrome px-4">
        <button
          type="button"
          aria-label="Back to monetization"
          onClick={() => router.push(backHref)}
          className="-ml-1 flex size-8 items-center justify-center text-text focus-visible:ring-2 focus-visible:ring-accent"
        >
          <ArrowLeftIcon className="size-6" aria-hidden="true" />
        </button>
        <h1 className="ml-2 flex-1 text-[17px] font-semibold">{title}</h1>
        {status && <span className="rounded-card bg-accent/[0.12] px-2 py-1 text-[11px] font-medium text-text-muted">{status}</span>}
      </header>
      {children}
    </main>
  );
}
