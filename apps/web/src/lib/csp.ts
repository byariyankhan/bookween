// The site's Content-Security-Policy, in one place — next.config.ts sends
// it on every rendered page and proxy.ts re-sends it on every admin
// response (a middleware-set header REPLACES the config one, so the admin
// branch must carry the FULL policy, not just its stricter
// frame-ancestors, or setting the latter would silently strip the rest).
//
// This is a containment CSP, not a nonce-strict one. `script-src` keeps
// 'unsafe-inline' because Next.js boots hydration through inline scripts
// and the GA snippet is inline; per-request nonces would also break the
// statically-generated pages, whose HTML is baked at build time. What this
// policy DOES shut is everything else an injected payload needs: loading a
// script from an attacker's domain, eval (production has no
// 'unsafe-eval'), plugins (object-src), <base> hijacking, posting a form
// off-site, and being framed. Stored XSS itself is handled structurally —
// article bodies are Tiptap JSON rendered through a schema, never raw
// HTML. Moving to a nonce-based strict-dynamic policy is the known next
// step and needs the static pages made dynamic first.
//
// GA hosts are Google's own documented set for gtag.js. Images come only
// from our own R2 (media.bookween.com now; *.r2.dev still resolves for
// anything cached from before the media-domain migration), data: (the
// admin TOTP QR is a server-rendered data URL) and blob: (the editor's
// local upload previews).

const MEDIA_HOSTS = "https://media.bookween.com https://*.r2.dev";
const GA_SCRIPT = "https://www.googletagmanager.com";
const GA_CONNECT =
  "https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com https://stats.g.doubleclick.net";

// Paddle checkout (join-membership-button.tsx): Paddle.js from their CDN,
// the overlay itself as an iframe from their buy hosts, and its API calls.
// Sandbox hosts are listed unconditionally — which environment is ACTIVE
// is decided server-side by PADDLE_ENV, and allowlisting Paddle's own
// other host costs nothing.
const PADDLE_SCRIPT = "https://cdn.paddle.com";
const PADDLE_FRAME = "https://buy.paddle.com https://sandbox-buy.paddle.com";
const PADDLE_CONNECT =
  "https://checkout-service.paddle.com https://sandbox-checkout-service.paddle.com https://cdn.paddle.com";

export function contentSecurityPolicy({
  frameAncestors,
  isDev,
}: {
  // 'self' for the public site (matches X-Frame-Options SAMEORIGIN);
  // 'none' for the dashboard (matches its X-Frame-Options DENY).
  frameAncestors: "'self'" | "'none'";
  // next dev evaluates code with eval; the production bundle never does.
  isDev: boolean;
}): string {
  const scriptSrc = [
    "'self'",
    "'unsafe-inline'",
    GA_SCRIPT,
    PADDLE_SCRIPT,
    ...(isDev ? ["'unsafe-eval'"] : []),
  ].join(" ");

  return [
    "default-src 'self'",
    `script-src ${scriptSrc}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: ${MEDIA_HOSTS} ${GA_CONNECT}`,
    "font-src 'self' data:",
    // Dev only: next dev's hot-reload runs over a same-host websocket, and
    // not every browser lets 'self' match the ws: scheme.
    `connect-src 'self' ${GA_CONNECT} ${PADDLE_CONNECT}${isDev ? " ws:" : ""}`,
    `media-src 'self' ${MEDIA_HOSTS}`,
    // The checkout overlay is a Paddle-hosted iframe; everything else that
    // frames stays same-origin.
    `frame-src 'self' ${PADDLE_FRAME}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    `frame-ancestors ${frameAncestors}`,
    "worker-src 'self' blob:",
  ].join("; ");
}
