import { NextResponse } from "next/server";
import { policyDocuments, policyRoutes, type PolicyKey } from "@/components/legal/policy-content";

// A document answers to its key ("dataControls") AND to the last segment of
// its own path ("data-controls", "community-guidelines"). Native clients
// reach a policy from a URL — a deep link, or a row that mirrors the site's
// route — and a client that had to translate a path into a camelCase key
// would be holding a thirteenth copy of the list this endpoint exists to
// stop copying.
function resolve(key: string): PolicyKey | undefined {
  if (key in policyDocuments) return key as PolicyKey;
  const entry = Object.entries(policyRoutes).find(
    ([, route]) => route === `/${key}` || route === `/policies/${key}`,
  );
  return entry?.[0] as PolicyKey | undefined;
}

// The twelve written documents, as data.
//
// Added FOR native clients, and deliberately NOT as a copy: `policy-content.ts`
// is what /terms, /privacy, /data-controls, /security and the eight /policies
// pages render, and this hands the app the same object. Porting the prose into
// Kotlin instead would be twelve documents in two places, and the first edit
// to either would make the app quietly state a policy the site does not.
//
// Public, because the pages are: a reader can open the Terms before they have
// an account, and this is the same text a crawler already gets.
//
// `updated` is per document and travels with it. It is the fact a reader uses
// to decide whether they have already read the current terms, so a client must
// never substitute one date for all twelve.
export async function GET(
  _request: Request,
  { params }: RouteContext<"/api/v1/policies/[key]">,
) {
  const { key: requested } = await params;
  const key = resolve(requested);
  const document = key && policyDocuments[key];
  if (!key || !document) {
    return NextResponse.json({ error: "No such policy" }, { status: 404 });
  }

  return NextResponse.json({
    key,
    route: policyRoutes[key],
    title: document.title,
    updated: document.updated,
    description: document.description,
    intro: document.intro,
    sections: document.sections.map((section) => ({
      heading: section.heading,
      paragraphs: section.paragraphs ?? [],
      bullets: section.bullets ?? [],
    })),
    closing: document.closing ?? null,
    // Resolved rather than left as keys: the related strip shows each
    // document's own title, and a client that had to map key to title would
    // be holding a thirteenth copy of the list.
    related: document.related.map((related) => ({
      key: related,
      route: policyRoutes[related],
      title: policyDocuments[related].title,
    })),
  });
}
