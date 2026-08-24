"use client";

import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { MobileBottomSheet } from "@/components/ui/mobile-bottom-sheet";

export function AccountUpdateSheet({ children }: { children: ReactNode }) {
  const router = useRouter();

  return (
    <main className="min-h-screen bg-canvas text-text md:flex md:justify-center md:bg-[#050912] md:py-8">
      <MobileBottomSheet
        ariaLabel="Account update"
        onClose={() => router.push("/")}
        className="min-h-screen w-full bg-surface pt-3 md:min-h-[451px] md:max-w-[375px] md:rounded-[28px] md:shadow-card"
      >
        {children}
      </MobileBottomSheet>
    </main>
  );
}
