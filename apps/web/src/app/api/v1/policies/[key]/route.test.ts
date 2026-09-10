import { describe, expect, it } from "vitest";
import { GET } from "./route";
import { policyDocuments, policyRoutes, type PolicyKey } from "@/components/legal/policy-content";

// A policy is reached from a URL, not from a key.
//
// The app's rows mirror the site's routes — /terms, /policies/community-guidelines
// — so what it has in hand is a path segment. If this endpoint answered only to
// the camelCase key, every native client would need its own key↔slug table,
// which is the thirteenth copy of the list this endpoint exists to prevent.
function ask(key: string) {
  return GET(new Request(`https://bookween.com/api/v1/policies/${key}`), {
    params: Promise.resolve({ key }),
  });
}

describe("the policy endpoint", () => {
  it("answers to every document's own key", async () => {
    for (const key of Object.keys(policyDocuments) as PolicyKey[]) {
      const response = await ask(key);
      expect(response.status, key).toBe(200);
      expect((await response.json()).title).toBe(policyDocuments[key].title);
    }
  });

  it("answers to the last segment of every document's own route", async () => {
    for (const [key, route] of Object.entries(policyRoutes)) {
      const slug = route.split("/").pop() as string;
      const response = await ask(slug);
      expect(response.status, slug).toBe(200);
      const body = await response.json();
      // Resolved to the canonical key, whichever spelling was asked for, so a
      // client never has to know which of the two it used.
      expect(body.key).toBe(key);
      expect(body.route).toBe(route);
    }
  });

  it("refuses anything that is not one of the twelve", async () => {
    const response = await ask("../../etc/passwd");
    expect(response.status).toBe(404);
  });

  it("carries each document's OWN updated date", async () => {
    // The twelve happen to share a date today, so this cannot assert they
    // differ. It asserts the thing that must hold when one of them is next
    // edited: the date served is the one on that document, never a constant
    // this route decided for all of them.
    for (const key of Object.keys(policyDocuments) as PolicyKey[]) {
      const body = await (await ask(key)).json();
      expect(body.updated, key).toBe(policyDocuments[key].updated);
    }
  });

  it("resolves related policies to titles the client can draw", async () => {
    const body = await (await ask("terms")).json();
    expect(body.related.length).toBeGreaterThan(0);
    for (const related of body.related) {
      expect(related.title).toBe(policyDocuments[related.key as PolicyKey].title);
      expect(related.route).toBe(policyRoutes[related.key as PolicyKey]);
    }
  });
});
