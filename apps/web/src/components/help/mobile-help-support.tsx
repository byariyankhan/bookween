"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeftIcon, ChevronDownIcon, ChevronRightIcon, EnvelopeIcon } from "@/components/ui/icons";

const faqs = [
  {
    question: "How do I write an article?",
    answer:
      "To write an article, tap the plus (+) icon in the main tab bar or visit your Writer Studio on desktop. Draft, preview, and hit publish.",
  },
  {
    question: "How does monetization work?",
    answer:
      "Eligible verified publishers can apply for monetization. Once approved, your earnings and withdrawal options will appear in Monetization.",
  },
];

export function MobileHelpSupport() {
  const router = useRouter();
  const [openQuestion, setOpenQuestion] = useState(0);

  function goBack() {
    if (window.history.length > 1) {
      router.back();
      return;
    }
    router.push("/");
  }

  return (
    <div className="mobile-page-no-nav-offset min-h-screen bg-canvas pb-10 md:hidden">
      <header className="flex h-14 items-center border-b border-border bg-chrome px-5">
        <button
          type="button"
          aria-label="Go back"
          onClick={goBack}
          className="-ml-1 flex size-8 items-center justify-center text-text focus-visible:ring-2 focus-visible:ring-accent"
        >
          <ArrowLeftIcon className="size-5" aria-hidden="true" />
        </button>
        <h1 className="ml-3 text-[17px] font-semibold text-text">Help &amp; Support</h1>
      </header>

      <section aria-labelledby="faq-heading" className="pt-5">
        <h2 id="faq-heading" className="px-5 pb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-text-muted">
          Frequently Asked Questions
        </h2>
        <div>
          {faqs.map((faq, index) => {
            const isOpen = openQuestion === index;

            return (
              <div key={faq.question} className="border-b border-border">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  className="flex min-h-14 w-full items-center justify-between gap-4 px-5 py-3 text-left focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent"
                  onClick={() => setOpenQuestion(isOpen ? -1 : index)}
                >
                  <span className="text-sm font-medium text-text">{faq.question}</span>
                  <ChevronDownIcon
                    className={`size-4 shrink-0 text-text-muted transition-transform ${isOpen ? "rotate-180" : ""}`}
                    aria-hidden="true"
                  />
                </button>
                {isOpen && <p className="px-5 pb-4 text-[13px] leading-5 text-text-muted">{faq.answer}</p>}
              </div>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="contact-heading" className="pt-5">
        <h2 id="contact-heading" className="px-5 pb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-text-muted">
          Contact Us
        </h2>
        <a
          href="mailto:support@bookween.com"
          className="flex h-14 items-center gap-3 px-5 text-sm text-text transition-colors hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent"
        >
          <EnvelopeIcon className="size-5 text-text" aria-hidden="true" />
          <span className="flex-1">Email Support</span>
          <ChevronRightIcon className="size-4 text-text-muted" aria-hidden="true" />
        </a>
      </section>
    </div>
  );
}
