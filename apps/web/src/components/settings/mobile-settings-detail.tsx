"use client";

import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { ArrowLeftIcon } from "@/components/ui/icons";

export function MobileSettingsDetail({ title, children }: { title: string; children: ReactNode }) {
  const router = useRouter();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  function goBack() {
    router.push("/settings");
  }

  return (
    <div className="mobile-page-no-nav-offset min-h-screen bg-canvas pb-10 md:hidden">
      <header className="flex h-14 items-center border-b border-border bg-chrome px-5">
        <button
          type="button"
          aria-label="Back to settings"
          onClick={goBack}
          className="-ml-1 flex size-8 items-center justify-center text-text focus-visible:ring-2 focus-visible:ring-accent"
        >
          <ArrowLeftIcon className="size-5" aria-hidden="true" />
        </button>
        <h1 className="ml-3 text-[17px] font-semibold text-text">{title}</h1>
      </header>
      <main className="px-5 py-6">{children}</main>
    </div>
  );
}
