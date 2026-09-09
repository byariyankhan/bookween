"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { ArrowLeftIcon } from "@/components/ui/icons";

// Shared chrome for the settings detail routes (/settings/profile,
// /settings/account), both breakpoints: the mobile compact header below
// md, and the desktop-settings frame's centered surface panel at md+.
// Children render exactly once — the form isn't mounted twice per
// breakpoint (the old shell mounted it in both branches).

export function SettingsDetail({ title, children }: { title: string; children: ReactNode }) {
  const router = useRouter();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  function goBack() {
    router.push("/settings");
  }

  return (
    <div className="mobile-page-no-nav-offset min-h-screen bg-canvas pb-10 md:pb-20">
      <header className="flex h-14 items-center border-b border-border bg-chrome px-5 md:hidden">
        <button
          type="button"
          aria-label="Back to settings"
          onClick={goBack}
          className="tap-target -ml-1 flex size-8 items-center justify-center text-text focus-visible:ring-2 focus-visible:ring-accent"
        >
          <ArrowLeftIcon className="size-5" aria-hidden="true" />
        </button>
        <h1 className="ml-3 text-[17px] font-semibold text-text">{title}</h1>
      </header>

      <div className="md:mx-auto md:mt-10 md:w-full md:max-w-[700px] md:rounded-2xl md:border md:border-border md:bg-surface md:p-10">
        <div className="hidden items-center gap-3 md:flex">
          <Link
            href="/settings"
            aria-label="Back to settings"
            className="flex size-9 items-center justify-center rounded-control border border-border bg-chrome text-text transition-colors hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-accent"
          >
            <ArrowLeftIcon className="size-[18px]" aria-hidden="true" />
          </Link>
          <h1 className="text-[28px] font-bold text-text">{title}</h1>
        </div>
        <main className="px-4 py-6 md:mt-6 md:p-0">{children}</main>
      </div>
    </div>
  );
}
