"use client";

import { useRouter } from "next/navigation";
import { Navbar } from "@/components/navigation/navbar";
import type { ReactNode } from "react";

// The chrome the frames repeat across sections — 06.14-06.18 (663:2 and
// its siblings) and 08.11 (664:2) all draw the same one: a 28px header row
// with a back chevron and a bold title, an optional muted line under it,
// then the content in a 14px-gapped column.
//
// One shell, both widths — the mobile frames are the column, and at md it
// centres. Near-identical page chromes are exactly the split this project
// spent a whole pass merging away, so this lives in ui/ rather than inside
// whichever section happened to need it first.
export function ScreenShell({
  title,
  subtitle,
  fallbackHref,
  desktop = "form",
  children,
}: {
  title: string;
  subtitle?: string;
  // Where back lands with no history to return to.
  fallbackHref: string;
  // "form" keeps the phone column at every width — the right measure for
  // the screens that are a single form (create/edit series, cancel a
  // membership); a 1000px-wide text input is not an improvement.
  //
  // "page" is 06's own desktop geometry: 948:2 / 950:128 / 950:170 all draw
  // a 1000 column at x=460 under the site navbar. Screens that LIST things
  // opt into it; the forms do not.
  desktop?: "form" | "page";
  children: ReactNode;
}) {
  const router = useRouter();

  function goBack() {
    if (window.history.length > 1) {
      router.back();
      return;
    }
    router.push(fallbackHref);
  }

  const isPage = desktop === "page";

  return (
    <div className="mobile-page-no-nav-offset min-h-screen bg-canvas">
      {isPage && (
        <div className="hidden md:block">
          <Navbar />
        </div>
      )}
      <div
        className={`mx-auto flex w-full max-w-[560px] flex-col gap-3.5 px-6 pb-10 pt-7 ${
          isPage ? "md:max-w-[1048px] md:gap-5 md:pb-20 md:pt-8" : ""
        }`}
      >
        <div className={`flex h-7 items-center ${isPage ? "md:h-9" : ""}`}>
          <button
            type="button"
            aria-label="Go back"
            onClick={goBack}
            className="tap-target -ml-1 flex h-7 items-center pr-1 text-[30px] leading-none text-text-secondary transition-colors hover:text-text focus-visible:ring-2 focus-visible:ring-accent"
          >
            &lsaquo;
          </button>
          <h1 className={`text-[18px] font-bold leading-tight text-text ${isPage ? "md:text-2xl" : ""}`}>
            {title}
          </h1>
        </div>
        {subtitle && <p className="text-[13px] leading-normal text-text-muted">{subtitle}</p>}
        {children}
      </div>
    </div>
  );
}
