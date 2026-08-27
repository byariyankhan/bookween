import { describe, expect, it } from "vitest";
import {
  isSeriesVisibility,
  MAX_ARTICLES_PER_SERIES,
  MAX_SCREEN_DESCRIPTION_LENGTH,
  MAX_SCREEN_TITLE_LENGTH,
} from "./series";

describe("isSeriesVisibility", () => {
  it("accepts exactly the two stored values", () => {
    expect(isSeriesVisibility("public")).toBe(true);
    expect(isSeriesVisibility("private")).toBe(true);
  });

  // `visibility` is a plain text column with a default, not an enum, so
  // this guard is the only thing between a request body and a value no
  // query will ever match again. "Public" with a capital P would save
  // cleanly and then be neither public nor private to every reader.
  it("refuses anything else, including near-misses and non-strings", () => {
    for (const value of ["Public", "PRIVATE", "", "unlisted", null, undefined, 1, {}, ["public"]]) {
      expect(isSeriesVisibility(value)).toBe(false);
    }
  });
});

describe("series limits", () => {
  it("keeps a title short enough to read as one line and a description long enough to be one", () => {
    expect(MAX_SCREEN_TITLE_LENGTH).toBeLessThan(MAX_SCREEN_DESCRIPTION_LENGTH);
  });

  it("bounds a series so one save cannot rewrite an unbounded number of posts", () => {
    expect(MAX_ARTICLES_PER_SERIES).toBeGreaterThan(0);
    expect(Number.isInteger(MAX_ARTICLES_PER_SERIES)).toBe(true);
  });
});
