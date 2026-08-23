import type { ReactNode } from "react";

export function AccountUpdateSheet({ children }: { children: ReactNode }) {
  return (
    <main className="min-h-screen bg-canvas text-text md:flex md:justify-center md:bg-[#050912] md:py-8">
      <section className="min-h-screen w-full bg-surface pt-3 md:min-h-[451px] md:max-w-[375px] md:rounded-[28px] md:shadow-card">
        <div className="mx-auto h-1 w-10 rounded-pill bg-[#4D5966]/50" aria-hidden="true" />
        {children}
      </section>
    </main>
  );
}
