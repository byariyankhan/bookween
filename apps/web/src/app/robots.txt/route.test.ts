import { describe, expect, it } from "vitest";
import { GET } from "./route";

function robotsFor(host: string): Promise<string> {
  return Promise.resolve(GET(new Request("https://example.test/robots.txt", { headers: { host } })))
    .then((response) => response.text());
}

describe("robots.txt", () => {
  it("refuses every crawler on the dashboard host", async () => {
    const body = await robotsFor("dashboard.bookween.com");
    expect(body).toBe("User-agent: *\nDisallow: /\n");
    // The AI allow-list must never leak onto the dashboard host — that
    // would invite exactly the crawlers the dashboard must never see.
    expect(body).not.toMatch(/GPTBot|Allow:/);
  });

  it("allows crawling and names the AI crawlers on the public host", async () => {
    const body = await robotsFor("bookween.com");
    expect(body).toMatch(/^User-agent: \*\nAllow: \/\nDisallow: \/api\/$/m);
    for (const bot of ["GPTBot", "ClaudeBot", "PerplexityBot", "Google-Extended"]) {
      expect(body).toContain(`User-agent: ${bot}`);
    }
  });

  it("advertises both the sitemap and the feed", async () => {
    const body = await robotsFor("bookween.com");
    expect(body).toContain("/sitemap.xml");
    expect(body).toContain("/feed.xml");
  });

  it("gives every named AI crawler an Allow line of its own", async () => {
    const body = await robotsFor("bookween.com");
    const agents = body.match(/^User-agent: (?!\*)/gm) ?? [];
    const allows = body.match(/^Allow: \/$/gm) ?? [];
    // one Allow per named agent, plus the wildcard block's own
    expect(allows.length).toBe(agents.length + 1);
  });
});
