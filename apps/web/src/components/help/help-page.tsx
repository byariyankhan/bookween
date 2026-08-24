import { Navbar } from "@/components/navigation/navbar";
import { MobileHelpSupport } from "@/components/help/mobile-help-support";

export function HelpPage() {
  return (
    <div className="min-h-screen bg-canvas">
      <div className="hidden md:block">
        <Navbar hideSearch />
      </div>
      <MobileHelpSupport />
      <main className="mx-auto hidden max-w-[760px] px-8 py-16 md:block">
        <h1 className="text-3xl font-bold text-text">Help &amp; Support</h1>
        <p className="mt-3 text-base text-text-muted">Answers to common Bookween questions.</p>
        <div className="mt-10 divide-y divide-border rounded-card border border-border bg-surface">
          {faqs.map((faq) => (
            <section key={faq.question} className="px-6 py-5">
              <h2 className="text-base font-semibold text-text">{faq.question}</h2>
              <p className="mt-2 text-sm leading-6 text-text-muted">{faq.answer}</p>
            </section>
          ))}
        </div>
        <a
          href="mailto:support@bookween.com"
          className="mt-8 inline-flex h-11 items-center rounded-pill bg-accent px-5 text-sm font-semibold text-accent-contrast transition-colors hover:bg-accent-hover focus-visible:ring-2 focus-visible:ring-accent"
        >
          Email Support
        </a>
      </main>
    </div>
  );
}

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
