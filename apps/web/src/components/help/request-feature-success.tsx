import Link from "next/link";
import { SupportPage } from "@/components/help/support-page";
import { CheckIcon } from "@/components/ui/icons";

export function RequestFeatureSuccess() {
  return (
    <SupportPage title="Request a Feature">
      <div className="flex flex-col items-center px-8 pt-24 text-center md:items-start md:px-0 md:pt-0 md:text-left">
        <div className="flex size-[88px] items-center justify-center rounded-full bg-accent md:size-16">
          <CheckIcon className="size-9 text-accent-contrast md:size-7" aria-hidden="true" />
        </div>
        <h2 className="mt-8 text-[24px] font-bold text-text md:mt-6 md:text-3xl">
          Request submitted
        </h2>
        <p className="mt-4 max-w-md text-sm leading-5 text-text-muted md:text-base md:leading-7">
          Thanks for helping shape Bookween. We&apos;ll review your suggestion and consider it as
          we plan future improvements.
        </p>
        <Link
          href="/"
          className="btn-primary mt-10 flex h-12 w-full items-center justify-center rounded-control text-sm font-semibold text-accent-contrast md:h-11 md:w-auto md:px-5"
        >
          Back to Home
        </Link>
      </div>
    </SupportPage>
  );
}
