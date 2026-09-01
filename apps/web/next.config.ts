import type { NextConfig } from "next";
import { contentSecurityPolicy } from "./src/lib/csp";

// Baseline security response headers, applied to every route.
// The CSP is the containment variant built in src/lib/csp.ts (see the
// reasoning there) — a nonce-strict policy is a separate, carefully-tested
// change because the statically-generated pages bake their inline scripts
// at build time.
const securityHeaders = [
  {
    key: "Content-Security-Policy",
    value: contentSecurityPolicy({
      frameAncestors: "'self'",
      isDev: process.env.NODE_ENV !== "production",
    }),
  },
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
