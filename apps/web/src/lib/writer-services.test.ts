import { describe, expect, it } from "vitest";
import { addServiceLabel, normalizeServiceUrl, servicesTabLabel } from "@/lib/writer-services";

describe("normalizeServiceUrl", () => {
  it("adds https:// to a bare domain", () => {
    expect(normalizeServiceUrl("example.com/book")).toBe("https://example.com/book");
  });

  it("refuses anything that is not a real web destination", () => {
    // These become clickable cards on a public profile, so a javascript: or
    // data: URL here would be a stored-XSS delivery mechanism.
    expect(normalizeServiceUrl("javascript:alert(1)")).toBeNull();
    expect(normalizeServiceUrl("data:text/html,<script>alert(1)</script>")).toBeNull();
    expect(normalizeServiceUrl("just a sentence")).toBeNull();
    expect(normalizeServiceUrl("")).toBeNull();
  });

  it("requires a dotted hostname, so a bare word cannot become a link", () => {
    expect(normalizeServiceUrl("localhost")).toBeNull();
  });

  it("refuses an absurdly long URL", () => {
    expect(normalizeServiceUrl(`https://example.com/${"a".repeat(3000)}`)).toBeNull();
  });
});

describe("servicesTabLabel", () => {
  it("follows the writer's verified category", () => {
    expect(servicesTabLabel("author")).toBe("Books");
    expect(servicesTabLabel("photographer")).toBe("Portfolio");
    expect(servicesTabLabel("physician")).toBe("Services");
  });

  it("falls back to Services for a category added later in the dashboard", () => {
    expect(servicesTabLabel("category-that-does-not-exist-yet")).toBe("Services");
  });
});

describe("addServiceLabel", () => {
  it("matches the resolved tab label", () => {
    expect(addServiceLabel("Books")).toBe("Add Book");
    expect(addServiceLabel("Portfolio")).toBe("Add Portfolio Item");
    expect(addServiceLabel("Services")).toBe("Add Service");
  });

  it("stays neutral for an admin's custom label, which cannot be pluralised safely", () => {
    expect(addServiceLabel("Publications")).toBe("Add Item");
  });
});
