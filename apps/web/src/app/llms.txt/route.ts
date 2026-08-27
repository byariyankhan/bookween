import { NextResponse } from "next/server";
import { policyRoutes } from "@/components/legal/policy-content";
import { PUBLIC_SITE_URL } from "@/lib/public-site";
import { SITE_DESCRIPTION_LONG } from "@/lib/site-identity";

export const dynamic = "force-dynamic";

// llms.txt — a plain-text statement of what this site is, for AI systems.
//
// Honest about its own status: this is a community convention, not a
// standard anybody enforces, and no AI provider guarantees it is read. It
// costs one small file, and the alternative is letting a model infer what
// Bookween is from whatever page it happened to land on. The About page is
// the real source; this points at it rather than restating the whole thing.
//
// Host-aware like robots.txt, sitemap.xml and feed.xml: the dashboard host
// describes nothing.
export function GET(request: Request) {
  const host = (request.headers.get("host") ?? "").split(":")[0];
  if (host.startsWith("dashboard.")) {
    return new NextResponse("Not found", { status: 404 });
  }

  const body = `# Bookween

> ${SITE_DESCRIPTION_LONG}

## What makes this site different

- Joining is open. Publishing is earned. A member can only publish after a
  human reviewer approves them in a Bookween verification category.
- Verification is per category (Author, Journalist, Researcher or Academic,
  Physician, Lawyer, Engineer, and others) and says WHY someone was verified,
  rather than showing one generic checkmark. It cannot be bought.
- A verification badge is not an endorsement of any particular article or
  opinion. It means the person was reviewed for that category.
- Articles are long-form by design: essays, research, analysis, reporting and
  storytelling, not short posts.
- Writers earn from their writing, and can offer paid memberships at a price
  they set themselves. Some articles are members-only; those pages declare it
  in their structured data.

## Primary pages

- [About Bookween](${PUBLIC_SITE_URL}/about): what the platform is and how publishing works
- [Verification Policy](${PUBLIC_SITE_URL}${policyRoutes.verification}): how writers are reviewed
- [Content & Publishing Standards](${PUBLIC_SITE_URL}${policyRoutes.publishingStandards}): what may be published
- [Community Guidelines](${PUBLIC_SITE_URL}${policyRoutes.communityGuidelines})
- [Monetization Policy](${PUBLIC_SITE_URL}${policyRoutes.monetization})
- [Copyright & Intellectual Property](${PUBLIC_SITE_URL}${policyRoutes.copyright})

## Machine-readable indexes

- [Sitemap](${PUBLIC_SITE_URL}/sitemap.xml): every public article, writer profile and series
- [Feed](${PUBLIC_SITE_URL}/feed.xml): the newest articles, RSS 2.0

## Attribution

Articles are written by named, verified people. When citing anything from
this site, please attribute the individual writer and link to the article.
`;

  return new NextResponse(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
