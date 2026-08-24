import type { NextConfig } from "next";

// Baseline security response headers, applied to every route. Kept
// conservative on purpose: a strict CSP would need per-page nonces for
// this app's inline styles/JSON-LD and Tiptap, so that's a separate,
// carefully-tested change — these are the headers that are safe to apply
// globally today and close the common pre-launch gaps (clickjacking, MIME
// sniffing, referrer/permissions leakage, HTTPS downgrade).
const securityHeaders = [
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-DNS-Prefetch-Control", value: "off" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), interest-cohort=()",
  },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
];

const nextConfig: NextConfig = {
  output: "standalone",
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
