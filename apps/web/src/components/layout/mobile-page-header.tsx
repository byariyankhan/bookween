"use client";

import { useRouter } from "next/navigation";
import { ArrowLeftIcon } from "@/components/ui/icons";

export function MobilePageHeader({
  title,
  fallbackHref = "/help",
  desktop = "chrome",
}: {
  title: string;
  // Where back lands when there's no history to return to — the support
  // pages' original /help default; other simple pages (e.g. /reports)
  // pass their own sensible home.
  fallbackHref?: string;
  // "chrome" keeps the phone's full-bleed bar at every width. "column" is
  // 948:2's desktop shape: the same back + title row, unbordered, centred
  // on the page's own column under the site navbar. One node, two widths —
  // a second title element at md would be the split this project keeps
  // deleting.
  desktop?: "chrome" | "column";
}) {
  const router = useRouter();

  function goBack() {
    if (window.history.length > 1) {
      router.back();
      return;
    }
    router.push(fallbackHref);
  }

  return (
    <header
      className={`flex h-14 items-center border-b border-border bg-chrome px-5 ${
        desktop === "column"
          ? "md:mx-auto md:h-auto md:w-full md:max-w-[1048px] md:border-0 md:bg-transparent md:px-6 md:pt-8"
          : ""
      }`}
    >
      <button
        type="button"
        aria-label="Go back"
        onClick={goBack}
        className="tap-target -ml-1 flex size-8 items-center justify-center text-text focus-visible:ring-2 focus-visible:ring-accent"
      >
        <ArrowLeftIcon className="size-5" aria-hidden="true" />
      </button>
      <h1
        className={`ml-3 text-[17px] font-semibold text-text ${
          desktop === "column" ? "md:text-2xl md:font-bold" : ""
        }`}
      >
        {title}
      </h1>
    </header>
  );
}
