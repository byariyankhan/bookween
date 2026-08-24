// Real server-side file-type detection by magic bytes, for anywhere a
// client-reported Content-Type/filename extension can't be trusted (a
// browser sets `File.type` from the OS's MIME registry, which can be wrong,
// missing, or trivially spoofed in a raw multipart request — see the
// existing webp-upload bug this exact class of trust already caused
// elsewhere in this app, documented in AI_HANDOFF.md). Only the three types
// the verification-document upload accepts; this is not a general sniffer.
const SIGNATURES = [
  { type: "application/pdf" as const, bytes: [0x25, 0x50, 0x44, 0x46, 0x2d] }, // "%PDF-"
  { type: "image/jpeg" as const, bytes: [0xff, 0xd8, 0xff] },
  { type: "image/png" as const, bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
];

export type SniffedDocumentType = (typeof SIGNATURES)[number]["type"];

export function sniffDocumentType(buffer: Buffer): SniffedDocumentType | null {
  for (const { type, bytes } of SIGNATURES) {
    if (buffer.length >= bytes.length && bytes.every((byte, i) => buffer[i] === byte)) {
      return type;
    }
  }
  return null;
}
