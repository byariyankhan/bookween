import { AboutBookweenContent } from "@/components/help/about-bookween-content";
import { SupportPage } from "@/components/help/support-page";

export function AboutBookweenPage() {
  return (
    <SupportPage
      title="About Bookween"
      description="Ideas deserve more than a few seconds of attention."
    >
      <div className="px-4 pt-8 md:px-0 md:pt-0">
        <p className="text-xs font-medium uppercase text-accent md:hidden">Bookween</p>
        <h2 className="mt-2 text-3xl font-bold text-text md:hidden">
          Ideas worth spending time with.
        </h2>
        <div className="mt-8 md:mt-12">
          <AboutBookweenContent />
        </div>
        <p className="mt-10 text-xs text-text-muted md:mt-12 md:text-sm">
          © 2026 Bookween. All rights reserved.
        </p>
      </div>
    </SupportPage>
  );
}
