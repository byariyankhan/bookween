import { describe, expect, it } from "vitest";
import { jsonLdScript, organizationJsonLd, SITE_DESCRIPTION, webSiteJsonLd } from "./site-identity";

describe("site identity JSON-LD", () => {
  it("survives the injection guard as valid JSON", () => {
    const raw = jsonLdScript({ "@graph": [organizationJsonLd(), webSiteJsonLd()] });
    expect(raw).not.toContain("<");
    // The guard escapes "<" as <, which JSON.parse turns back into "<".
    expect(() => JSON.parse(raw)).not.toThrow();
  });

  it("states the verification gate, which is the whole point of it", () => {
    const org = organizationJsonLd();
    expect(org.description).toMatch(/verification category/i);
    expect(org.description).toMatch(/publishing is earned/i);
  });

  it("keeps the meta description short enough to survive a search result", () => {
    // Google truncates around 155-160 characters. Longer is not an error,
    // but the distinguishing fact would be cut off, which defeats it.
    expect(SITE_DESCRIPTION.length).toBeLessThanOrEqual(160);
    expect(SITE_DESCRIPTION).toMatch(/verified writers/i);
  });

  it("points the sitelinks search box at a query the site actually accepts", () => {
    const site = webSiteJsonLd();
    const target = site.potentialAction.target.urlTemplate;
    // /search reads ?q= — see search/page.tsx. A template naming any other
    // parameter would render the search box inert.
    expect(target).toContain("/search?q={search_term_string}");
  });

  it("references the organization by @id so pages can point at one entity", () => {
    expect(webSiteJsonLd().publisher["@id"]).toBe(organizationJsonLd()["@id"]);
  });
});
