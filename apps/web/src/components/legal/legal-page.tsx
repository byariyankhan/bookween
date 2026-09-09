import Link from "next/link";
import { Navbar } from "@/components/navigation/navbar";
import { policyDocuments, policyRoutes, type PolicyKey } from "./policy-content";

const internalLinkPattern = /(\[[^\]]+\]\(\/[\w/-]+\))/g;
const internalLinkParts = /^\[([^\]]+)\]\((\/[\w/-]+)\)$/;

export function LegalPage({ policyKey }: { policyKey: PolicyKey }) {
  const content = policyDocuments[policyKey];

  return (
    <div className="min-h-screen bg-canvas">
      <Navbar />
      <main className="mx-auto max-w-[800px] px-4 py-10 pb-24 sm:px-8 sm:py-14">
        <article>
          <header className="border-b border-border pb-9">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-accent">Bookween policy</p>
            <h1 className="mt-3 text-3xl font-bold text-text sm:text-4xl">{content.title}</h1>
            <p className="mt-3 text-sm text-text-muted">Last updated: {content.updated}</p>
            <div className="mt-7 space-y-4 text-base leading-7 text-body">
              {content.intro.map((paragraph) => <p key={paragraph}><InlineContent value={paragraph} /></p>)}
            </div>
          </header>

          <div className="mt-10 space-y-10">
            {content.sections.map((section) => (
              <section key={section.heading}>
                <h2 className="text-xl font-semibold text-text">{section.heading}</h2>
                {section.paragraphs?.map((paragraph) => (
                  <p key={paragraph} className="mt-3 text-base leading-7 text-body"><InlineContent value={paragraph} /></p>
                ))}
                {section.bullets && (
                  <ul className="mt-3 list-disc space-y-2 pl-5 text-base leading-7 text-body marker:text-accent">
                    {section.bullets.map((bullet) => <li key={bullet}><InlineContent value={bullet} /></li>)}
                  </ul>
                )}
              </section>
            ))}
          </div>

          {content.closing && <p className="mt-12 border-l-2 border-accent pl-4 text-lg font-semibold leading-8 text-text">{content.closing}</p>}

          <aside aria-labelledby="related-policies" className="mt-14 border-t border-border pt-8">
            <h2 id="related-policies" className="text-lg font-semibold text-text">Related policies</h2>
            <nav className="mt-4 flex flex-wrap gap-2" aria-label="Related policies">
              {content.related.map((key) => (
                <Link key={key} href={policyRoutes[key]} className="rounded-pill border border-border px-3 py-2 text-sm text-text-muted transition-colors hover:border-accent hover:text-accent focus-visible:ring-2 focus-visible:ring-accent">
                  {policyDocuments[key].title}
                </Link>
              ))}
            </nav>
          </aside>
        </article>
      </main>
    </div>
  );
}

function InlineContent({ value }: { value: string }) {
  return value.split(internalLinkPattern).map((part, index) => {
    const match = part.match(internalLinkParts);
    if (!match) return part;
    return <Link key={`${match[2]}-${index}`} href={match[2]} className="font-medium text-accent underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-accent">{match[1]}</Link>;
  });
}
