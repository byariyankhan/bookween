import { MobileFeedbackForm } from "@/components/help/mobile-feedback-form";
import { DesktopSupportPage } from "@/components/help/desktop-support-page";
import { MobileSupportHeader } from "@/components/help/mobile-support-header";

export function MobileReportProblemPage() {
  return (
    <>
      <div className="mobile-page-no-nav-offset min-h-screen bg-canvas pb-10 md:hidden">
        <MobileSupportHeader title="Report a Problem" />
        <MobileFeedbackForm kind="problem" />
      </div>
      <DesktopSupportPage title="Report a Problem" description="Tell us what happened and where you noticed it. Clear details help us investigate and fix issues faster.">
        <a href="mailto:support@bookween.com?subject=Bookween%20problem%20report" className="btn-primary mt-8 inline-flex h-11 items-center rounded-pill px-5 text-sm font-semibold text-accent-contrast">
          Email a Problem Report
        </a>
      </DesktopSupportPage>
    </>
  );
}
