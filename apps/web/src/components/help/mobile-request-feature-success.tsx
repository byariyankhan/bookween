import Link from "next/link";
import { CheckIcon } from "@/components/ui/icons";
import { DesktopSupportPage } from "@/components/help/desktop-support-page";
import { MobileSupportHeader } from "@/components/help/mobile-support-header";

export function MobileRequestFeatureSuccess() {
  return (
    <>
      <div className="mobile-page-no-nav-offset flex min-h-screen flex-col bg-canvas md:hidden">
        <MobileSupportHeader title="Request a Feature" />
        <main className="flex flex-1 flex-col px-8 pt-[205px] text-center">
          <div className="mx-auto flex size-[88px] items-center justify-center rounded-full bg-accent">
            <CheckIcon className="size-9 text-accent-contrast" aria-hidden="true" />
          </div>
          <h2 className="mt-8 text-[24px] font-bold text-text">Request submitted</h2>
          <p className="mt-4 text-sm leading-5 text-text-muted">
            Thanks for helping shape Bookween. We&apos;ll review your suggestion and consider it as we plan future improvements.
          </p>
          <Link href="/" className="btn-primary mt-auto mb-10 flex h-12 items-center justify-center rounded-pill text-sm font-semibold text-accent-contrast">
            Back to Home
          </Link>
        </main>
      </div>
      <DesktopSupportPage title="Request submitted" description="Thanks for helping shape Bookween. We&apos;ll review your suggestion as we plan future improvements.">
        <Link href="/" className="btn-primary mt-8 inline-flex h-11 items-center rounded-pill px-5 text-sm font-semibold text-accent-contrast">Back to Home</Link>
      </DesktopSupportPage>
    </>
  );
}
