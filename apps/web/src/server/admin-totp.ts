import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

// RFC 6238 TOTP, implemented directly on node:crypto rather than pulled from
// a package — the algorithm is ~40 lines and fully specified, and this is the
// second factor guarding every moderation action on the platform, so it's the
// one place where NOT adding a supply-chain dependency is worth the code.
// Same reasoning as the scrypt password hashing in admin-auth.ts.

const STEP_SECONDS = 30;
const DIGITS = 6;
// Accept the neighbouring steps too — phone and server clocks drift, and a
// code typed at second 29 would otherwise fail. One step each way is the
// usual allowance (RFC 6238 §5.2 warns against widening it further).
const SKEW_STEPS = 1;

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function base32Encode(buffer: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = "";
  for (const byte of buffer) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

function base32Decode(input: string): Buffer {
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (const char of input.replace(/=+$/, "").toUpperCase()) {
    const index = BASE32_ALPHABET.indexOf(char);
    if (index === -1) continue;
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

// 20 random bytes = 160 bits, the size RFC 4226 recommends for HOTP/TOTP
// keys and what every authenticator app expects.
export function generateTotpSecret(): string {
  return base32Encode(randomBytes(20));
}

function hotp(secret: Buffer, counter: number): string {
  const counterBytes = Buffer.alloc(8);
  counterBytes.writeBigUInt64BE(BigInt(counter));
  const digest = createHmac("sha1", secret).update(counterBytes).digest();
  // Dynamic truncation (RFC 4226 §5.3): the low nibble of the last byte
  // picks the 4-byte window, whose top bit is masked off so the result is
  // a positive 31-bit integer on every platform.
  const offset = digest[digest.length - 1] & 0x0f;
  const binary =
    ((digest[offset] & 0x7f) << 24) |
    ((digest[offset + 1] & 0xff) << 16) |
    ((digest[offset + 2] & 0xff) << 8) |
    (digest[offset + 3] & 0xff);
  return String(binary % 10 ** DIGITS).padStart(DIGITS, "0");
}

function codesMatch(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

export function currentTotpStep(now: number = Date.now()): number {
  return Math.floor(now / 1000 / STEP_SECONDS);
}

// Returns the TOTP step the code belongs to (so the caller can persist it and
// refuse a replay), or null when the code is wrong. `lastUsedStep` is that
// stored value: any step at or below it has already been spent.
export function verifyTotp(
  secretBase32: string,
  code: string,
  lastUsedStep: number | null,
  now: number = Date.now(),
): number | null {
  const normalized = code.replace(/\D/g, "");
  if (normalized.length !== DIGITS) return null;

  const secret = base32Decode(secretBase32);
  if (secret.length === 0) return null;

  const step = currentTotpStep(now);
  for (let offset = -SKEW_STEPS; offset <= SKEW_STEPS; offset += 1) {
    const candidate = step + offset;
    if (lastUsedStep !== null && candidate <= lastUsedStep) continue;
    if (codesMatch(hotp(secret, candidate), normalized)) return candidate;
  }
  return null;
}

// The otpauth:// URI an authenticator app scans. The label carries the issuer
// prefix as well as the `issuer` parameter — older apps read one or the other.
export function totpUri(email: string, secretBase32: string): string {
  const issuer = "Bookween Dashboard";
  const label = `${encodeURIComponent(issuer)}:${encodeURIComponent(email)}`;
  const params = new URLSearchParams({
    secret: secretBase32,
    issuer,
    algorithm: "SHA1",
    digits: String(DIGITS),
    period: String(STEP_SECONDS),
  });
  return `otpauth://totp/${label}?${params.toString()}`;
}
