"use client";

import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { Navbar } from "@/components/navigation/navbar";
import { ArrowLeftIcon } from "@/components/ui/icons";

// The frame every support and about page sits in.
//
// It replaced `desktop-support-page.tsx` plus a per-page mobile wrapper on
// each of the five screens. Those were not two layouts of one page: the
// mobile tree rendered the real feedback FORM and the desktop tree rendered
// a `mailto:` link instead, so a reader on a laptop could not file a
// problem report through the site at all — though the endpoint the phone
// posts to has existed the whole time.
export function SupportPage({
  title,
  description,
  children,
}: {
  title: string;
  // Shown under the title at md+. A phone gets the compact header instead,
  // where the title alone is the whole chrome.
  description?: string;
  children?: ReactNode;
}) {
  const router = useRouter();

  function goBack() {
    if (window.history.length > 1) {
      router.back();
      return;
    }
    router.push("/");
  }

  return (
    <div className="mobile-page-no-nav-offset min-h-screen bg-canvas pb-10">
      <header className="flex h-14 items-center border-b border-border bg-chrome px-5 md:hidden">
        <button
          type="button"
          aria-label="Go back"
          onClick={goBack}
          className="tap-target -ml-1 flex size-8 items-center justify-center text-text focus-visible:ring-2 focus-visible:ring-accent"
        >
          <ArrowLeftIcon className="size-5" aria-hidden="true" />
        </button>
        <h1 className="ml-3 text-[17px] font-semibold text-text">{title}</h1>
      </header>

      <div className="hidden md:block">
        <Navbar hideSearch />
      </div>

      <main className="md:mx-auto md:max-w-[760px] md:px-8 md:py-16">
        <div className="hidden md:block">
          <h1 className="text-3xl font-bold text-text">{title}</h1>
          {description ? (
            <p className="mt-3 max-w-xl text-base leading-7 text-text-muted">{description}</p>
          ) : null}
        </div>
        {children}
      </main>
    </div>
  );
}
