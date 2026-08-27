import { PUBLIC_SITE_URL } from "@/lib/public-site";
import { policyRoutes } from "@/components/legal/policy-content";

// What Bookween is, in the one form a search engine can read.
//
// The About page already says all of this in prose, which is what AI systems
// read. This is the same statement in schema.org terms, which is what Google
// reads — and the part that was missing entirely: nothing on the site told a
// crawler that publishing here is gated, so a verified writer's page and any
// other page looked identical from the outside.
//
// Deliberately absent: sameAs (social profiles) — inventing URLs that may not
// exist would be worse than omitting the property. Add them when they exist.

export const ORGANIZATION_ID = `${PUBLIC_SITE_URL}/#organization`;
export const WEBSITE_ID = `${PUBLIC_SITE_URL}/#website`;

// Two descriptions on purpose, because they are read in different places.
//
// The short one is the <meta name="description">, which search results
// truncate around 155 characters — so the distinguishing fact (publishing is
// gated) has to come early, not after a clause about the platform.
export const SITE_DESCRIPTION =
  "Long-form essays, research, analysis and storytelling from verified writers. " +
  "Anyone can join and read; publishing is earned.";

// The long one goes into structured data and llms.txt, which are not
// truncated and are what an AI system quotes when asked what Bookween is.
// Every clause here is something the product actually does today: the
// verification gate, per-writer membership pricing, and earning from
// writing. No rates, no schedules, no promises — those are not built yet.
export const SITE_DESCRIPTION_LONG =
  "Bookween is a long-form publishing platform for essays, research, analysis and " +
  "storytelling. Anyone can join, read and take part in discussion, but only " +
  "writers approved in a Bookween verification category can publish \u2014 joining is " +
  "open, publishing is earned. Each verification category has its own standards " +
  "and tells readers why a writer was verified, rather than showing one generic " +
  "checkmark. Writers earn from their writing and can offer paid memberships at a " +
  "price they set themselves.";

export function organizationJsonLd() {
  return {
    "@type": "Organization",
    "@id": ORGANIZATION_ID,
    name: "Bookween",
    url: PUBLIC_SITE_URL,
    description: SITE_DESCRIPTION_LONG,
    logo: {
      "@type": "ImageObject",
      url: `${PUBLIC_SITE_URL}/web-app-manifest-512x512.png`,
      width: 512,
      height: 512,
    },
    // Google's own guidance for publishers: point at the standards a
    // publication holds itself to, rather than asserting quality directly.
    publishingPrinciples: `${PUBLIC_SITE_URL}${policyRoutes.publishingStandards}`,
    actionableFeedbackPolicy: `${PUBLIC_SITE_URL}${policyRoutes.appeals}`,
    correctionsPolicy: `${PUBLIC_SITE_URL}${policyRoutes.moderation}`,
    ethicsPolicy: `${PUBLIC_SITE_URL}${policyRoutes.communityGuidelines}`,
  };
}

export function webSiteJsonLd() {
  return {
    "@type": "WebSite",
    "@id": WEBSITE_ID,
    name: "Bookween",
    url: PUBLIC_SITE_URL,
    description: SITE_DESCRIPTION_LONG,
    publisher: { "@id": ORGANIZATION_ID },
    // The sitelinks search box. /search already takes ?q=.
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${PUBLIC_SITE_URL}/search?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };
}

// `<` escaped so no user-authored string can ever break out of the <script>
// tag — the standard JSON-LD injection guard, same as the article page's.
export function jsonLdScript(data: unknown): string {
  return JSON.stringify(data).replaceAll("<", "\\u003c");
}
