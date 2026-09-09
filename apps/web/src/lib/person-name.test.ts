import { describe, expect, it } from "vitest";
import { validatePersonName } from "./person-name";

describe("validatePersonName", () => {
  // The bug this file exists for. Before the fix, every one of these was
  // rejected with "First name can only contain letters." on a platform
  // whose readers and writers are Bengali.
  it.each([
    "আরিয়ান",
    "খান",
    "রহিম",
    "আকাশ",
    "সুমাইয়া",
    "মোহাম্মদ",
    "চৌধুরী",
  ])("accepts the Bengali name %s", (name) => {
    expect(validatePersonName(name, "First name")).toBeUndefined();
  });

  it.each(["Ariyan", "Müller", "O'Neill", "Jean-Luc", "Ægir", "Николай", "王明"])(
    "still accepts %s",
    (name) => {
      expect(validatePersonName(name, "Last name")).toBeUndefined();
    },
  );

  it("trims before judging", () => {
    expect(validatePersonName("  Ariyan  ", "First name")).toBeUndefined();
  });

  it("asks for a name when there is none", () => {
    expect(validatePersonName("   ", "First name")).toBe("Enter your first name.");
  });

  it("wants at least two letters, counting letters and not marks", () => {
    expect(validatePersonName("A", "First name")).toBe("First name must be at least 2 letters.");
    // মা is one letter (ম) plus one vowel sign, so it is one letter.
    expect(validatePersonName("মা", "First name")).toBe("First name must be at least 2 letters.");
    // খান is two letters (খ, ন) plus one vowel sign.
    expect(validatePersonName("খান", "First name")).toBeUndefined();
  });

  it("rejects what is not a name", () => {
    expect(validatePersonName("Khan2", "Last name")).toBe("Last name can only contain letters.");
    expect(validatePersonName("Khan!", "Last name")).toBe("Last name can only contain letters.");
    expect(validatePersonName("Khan-", "Last name")).toBe("Last name can only contain letters.");
    expect(validatePersonName("<script>", "Last name")).toBe("Last name can only contain letters.");
  });

  // A known limit of the two-letter rule, recorded rather than hidden: a
  // single-character CJK surname is one letter and is refused. Unchanged from
  // the rule this file was extracted from, and not the audience this platform
  // is built for — but it is a real name, so it is written down here rather
  // than left to be rediscovered.
  it("still refuses a single-character surname", () => {
    expect(validatePersonName("李", "Last name")).toBe("Last name must be at least 2 letters.");
  });

  it("does not accept invisible characters as a name on their own", () => {
    // ZWNJ and ZWJ belong inside a conjunct, not instead of a name.
    expect(validatePersonName("‌‍", "First name")).toBe(
      "First name must be at least 2 letters.",
    );
  });
});
