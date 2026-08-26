import { describe, expect, it } from "vitest";
import { sniffDocumentType } from "@/lib/file-signatures";

const withHeader = (bytes: number[]) => Buffer.concat([Buffer.from(bytes), Buffer.alloc(64)]);

// Verification documents are identified by their bytes, never by what the
// upload claims. A browser sets File.type from the OS MIME registry, which
// has already been wrong once in this app (a real .webp arrived with an
// empty type and was rejected), and in a raw multipart request it is simply
// attacker-controlled.
describe("sniffDocumentType", () => {
  it("recognises a PDF by its %PDF- header", () => {
    expect(sniffDocumentType(withHeader([0x25, 0x50, 0x44, 0x46, 0x2d]))).toBe("application/pdf");
  });

  it("recognises JPEG and PNG", () => {
    expect(sniffDocumentType(withHeader([0xff, 0xd8, 0xff]))).toBe("image/jpeg");
    expect(sniffDocumentType(withHeader([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe(
      "image/png",
    );
  });

  it("rejects content whose bytes are not one of the accepted types", () => {
    expect(sniffDocumentType(Buffer.from("<?php system($_GET[0]); ?>"))).toBeNull();
  });

  it("rejects a buffer too short to carry the signature", () => {
    // A truncated PNG header must not pass on a prefix match.
    expect(sniffDocumentType(Buffer.from([0x89, 0x50]))).toBeNull();
  });

  it("is unaffected by what the file claims to be, because it never sees it", () => {
    const zip = withHeader([0x50, 0x4b, 0x03, 0x04]);
    expect(sniffDocumentType(zip)).toBeNull();
  });
});
