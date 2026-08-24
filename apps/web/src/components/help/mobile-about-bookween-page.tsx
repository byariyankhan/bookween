import { AboutBookweenContent } from "@/components/help/about-bookween-content";
import { DesktopSupportPage } from "@/components/help/desktop-support-page";
import { MobileSupportHeader } from "@/components/help/mobile-support-header";

export function MobileAboutBookweenPage() {
  return (
    <>
      <div className="mobile-page-no-nav-offset min-h-screen bg-canvas pb-10 md:hidden">
        <MobileSupportHeader title="About Bookween" />
        <main className="px-6 pt-8">
          <p className="text-xs font-medium uppercase text-accent">Bookween</p>
          <h1 className="mt-2 text-3xl font-bold text-text">Ideas worth spending time with.</h1>
          <div className="mt-8"><AboutBookweenContent /></div>
          <p className="mt-10 text-xs text-text-muted">© 2026 Bookween. All rights reserved.</p>
        </main>
      </div>
      <DesktopSupportPage title="About Bookween" description="Ideas deserve more than a few seconds of attention.">
        <div className="mt-12"><AboutBookweenContent /></div>
        <p className="mt-12 text-sm text-text-muted">© 2026 Bookween. All rights reserved.</p>
      </DesktopSupportPage>
    </>
  );
}
