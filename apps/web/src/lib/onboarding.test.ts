import { describe, expect, it } from "vitest";
import { firstMissingStep, ONBOARDING_PATHS, stepPath } from "@/lib/onboarding";

const complete = {
  interests: ["history"],
  languages: ["bengali"],
  countryCode: "BD",
  regionCode: "C",
};

describe("firstMissingStep", () => {
  it("is null only when all three are answered", () => {
    expect(firstMissingStep(complete)).toBeNull();
  });

  it("asks for them in the order the screens run", () => {
    expect(firstMissingStep({ ...complete, interests: [], languages: [], countryCode: null }))
      .toBe("interests");
    expect(firstMissingStep({ ...complete, languages: [], countryCode: null })).toBe("language");
    expect(firstMissingStep({ ...complete, countryCode: null })).toBe("location");
  });

  it("treats an empty list as unanswered, not as an answer", () => {
    expect(firstMissingStep({ ...complete, interests: [] })).toBe("interests");
    expect(firstMissingStep({ ...complete, languages: [] })).toBe("language");
  });

  it("treats a missing profile row as nothing answered", () => {
    expect(
      firstMissingStep({ interests: null, languages: null, countryCode: null, regionCode: null }),
    ).toBe("interests");
  });

  // A country without a region is not a location: the whole point is which
  // part of the country, and half an answer would let the gate pass.
  it("refuses a country with no region, and a region with no country", () => {
    expect(firstMissingStep({ ...complete, regionCode: null })).toBe("location");
    expect(firstMissingStep({ ...complete, countryCode: null })).toBe("location");
  });

  it("names a real page for every step", () => {
    for (const step of ["interests", "language", "location"] as const) {
      expect(ONBOARDING_PATHS).toContain(stepPath(step));
    }
  });
});
