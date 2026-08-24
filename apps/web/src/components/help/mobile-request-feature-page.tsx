import { MobileFeedbackForm } from "@/components/help/mobile-feedback-form";
import { DesktopSupportPage } from "@/components/help/desktop-support-page";

export function MobileRequestFeaturePage() {
  return (
    <>
      <div className="mobile-page-no-nav-offset min-h-screen bg-canvas pb-10 md:hidden">
        <div className="h-14" aria-hidden="true" />
        <MobileFeedbackForm kind="feature" />
      </div>
      <DesktopSupportPage title="Request a Feature" description="Share an idea that could make Bookween better. You can send the details to our support team by email.">
        <a href="mailto:support@bookween.com?subject=Bookween%20feature%20request" className="btn-primary mt-8 inline-flex h-11 items-center rounded-pill px-5 text-sm font-semibold text-accent-contrast">
          Email a Feature Request
        </a>
      </DesktopSupportPage>
    </>
  );
}
