"use client";

import { useState } from "react";
import { FAQS } from "@/components/help/faqs";
import { SupportPage } from "@/components/help/support-page";
import { ChevronDownIcon, ChevronRightIcon, EnvelopeIcon } from "@/components/ui/icons";

// One page for both breakpoints. The two it replaced each carried their own
// copy of the FAQ list, and only the phone's version could be expanded — the
// desktop one printed every answer at once.
export function HelpPage() {
  const [openQuestion, setOpenQuestion] = useState(0);

  return (
    <SupportPage title="Help & Support" description="Answers to common Bookween questions.">
      <section aria-labelledby="faq-heading" className="pt-5 md:pt-10">
        <h2
          id="faq-heading"
          className="px-5 pb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-text-muted md:px-0 md:pb-4"
        >
          Frequently Asked Questions
        </h2>
        <div className="md:overflow-hidden md:rounded-card md:border md:border-border md:bg-surface">
          {FAQS.map((faq, index) => {
            const isOpen = openQuestion === index;

            return (
              <div key={faq.question} className="border-b border-border md:last:border-b-0">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  className="flex min-h-14 w-full items-center justify-between gap-4 px-5 py-3 text-left focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent md:px-6 md:py-5"
                  onClick={() => setOpenQuestion(isOpen ? -1 : index)}
                >
                  <span className="text-sm font-medium text-text md:text-base md:font-semibold">
                    {faq.question}
                  </span>
                  <ChevronDownIcon
                    className={`size-4 shrink-0 text-text-muted transition-transform ${isOpen ? "rotate-180" : ""}`}
                    aria-hidden="true"
                  />
                </button>
                {isOpen && (
                  <p className="px-5 pb-4 text-[13px] leading-5 text-text-muted md:px-6 md:pb-5 md:text-sm md:leading-6">
                    {faq.answer}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="contact-heading" className="pt-5 md:pt-8">
        <h2
          id="contact-heading"
          className="px-5 pb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-text-muted md:hidden"
        >
          Contact Us
        </h2>
        <a
          href="mailto:support@bookween.com"
          className="flex h-14 items-center gap-3 px-5 text-sm text-text transition-colors hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent md:inline-flex md:h-11 md:rounded-control md:bg-accent md:px-5 md:font-semibold md:text-accent-contrast md:hover:bg-accent-hover"
        >
          <EnvelopeIcon className="size-5 md:hidden" aria-hidden="true" />
          <span className="flex-1 md:flex-none">Email Support</span>
          <ChevronRightIcon className="size-4 text-text-muted md:hidden" aria-hidden="true" />
        </a>
      </section>
    </SupportPage>
  );
}
