"use client";

import { useRouter } from "next/navigation";
import { ArrowLeftIcon } from "@/components/ui/icons";

export function MobileSupportHeader({ title }: { title: string }) {
  const router = useRouter();

  function goBack() {
    if (window.history.length > 1) {
      router.back();
      return;
    }
    router.push("/help");
  }

  return (
    <header className="flex h-14 items-center border-b border-border bg-chrome px-5">
      <button
        type="button"
        aria-label="Go back"
        onClick={goBack}
        className="-ml-1 flex size-8 items-center justify-center text-text focus-visible:ring-2 focus-visible:ring-accent"
      >
        <ArrowLeftIcon className="size-5" aria-hidden="true" />
      </button>
      <h1 className="ml-3 text-[17px] font-semibold text-text">{title}</h1>
    </header>
  );
}
