/**
 * Reads every API route in the web app and reports what is measurably true
 * about it: the path it serves, the methods it exports, how it authenticates,
 * whether it is rate limited, and which status codes it can return.
 *
 * Plain text, no AST, no dependencies — the same approach as
 * apps/web/scripts/check-architecture.mjs, and for the same reason: this runs
 * in the deploy pipeline, and a gate that needs a parser is a gate that breaks
 * when the parser disagrees with the compiler.
 *
 * What it deliberately does NOT try to infer is the request and response
 * SHAPE. These routes hand-roll their validation — there is no zod, no schema
 * object to read — so the shape lives in the destructuring, the checks and the
 * SQL, and guessing it from text would produce a contract that is confidently
 * wrong. Shapes are written down in contract/operations.json by someone who
 * read the handler, and this extractor's job is to make sure that file can
 * never fall out of step with the routes it describes.
 */

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"];

/**
 * How a route proves who is calling. Kept in the same order the app resolves
 * them, so the most specific gate wins when a route uses more than one.
 */
const AUTH_MARKERS = [
  { marker: "requireAdminSession", auth: "admin", note: "dashboard session — a site session grants nothing here" },
  { marker: "requireStaffSession", auth: "admin", note: "dashboard staff session" },
  { marker: "requireWriterSession", auth: "writer-gate", note: "verified writer, re-read per request from profile.verifiedCategory" },
  { marker: "verifyPaddleSignature", auth: "webhook-hmac", note: "HMAC over the raw body, verified before the payload is parsed" },
  { marker: "auth.api.getSession", auth: "session", note: "Better-Auth session cookie" },
];

function* walk(dir) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      yield* walk(full);
      continue;
    }
    yield full;
  }
}

/** `src/app/api/articles/[id]/comments/route.ts` -> `/api/articles/[id]/comments` */
function servedPath(apiRoot, file) {
  const parts = relative(apiRoot, file).split(sep);
  parts.pop(); // route.ts
  return `/api${parts.length ? `/${parts.join("/")}` : ""}`;
}

function readPublicAllowlist(webRoot) {
  const path = join(webRoot, "src", "lib", "public-api-routes.ts");
  const source = readFileSync(path, "utf8");
  const entries = [...source.matchAll(/"([^"]*\/api\/[^"]*)"/g)].map((m) => m[1]);
  return new Set(entries);
}

function readArchitectureAllowlist(webRoot) {
  const path = join(webRoot, "scripts", "check-architecture.mjs");
  const source = readFileSync(path, "utf8");
  const block = /const PUBLIC_API_ROUTES = new Set\(\[([\s\S]*?)\]\);/.exec(source);
  if (!block) return new Set();
  return new Set([...block[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]));
}


/**
 * The body of one exported handler, found by brace matching from its
 * signature.
 *
 * Per-file analysis is not good enough here, and the case that proves it is
 * app/api/articles/[id]/comments/route.ts: its GET reads an OPTIONAL session
 * (`session?.user.id ?? null` — comments are public, and the session only
 * decides isLiked/isOwn) while its POST requires one. Judging the file as a
 * whole calls both "session", and a native client is then told it must sign a
 * reader in to show them a comment thread they can already read on the web.
 */
function handlerBody(source, method) {
  const signature = new RegExp(`export\\s+(?:async\\s+)?function\\s+${method}\\b`).exec(source);
  if (!signature) return null;

  // Step over the parameter list before looking for the body. Every handler in
  // this app destructures in its signature — `(request, { params }: RouteContext<...>)`
  // — so the first `{` after the name is the params object, not the body.
  // Matching from there returns ` params ` and the analysis silently reads
  // nothing at all.
  const parenOpen = source.indexOf("(", signature.index + signature[0].length);
  if (parenOpen === -1) return null;
  let parens = 0;
  let parenClose = -1;
  for (let i = parenOpen; i < source.length; i += 1) {
    if (source[i] === "(") parens += 1;
    else if (source[i] === ")") {
      parens -= 1;
      if (parens === 0) { parenClose = i; break; }
    }
  }
  if (parenClose === -1) return null;

  const open = source.indexOf("{", parenClose);
  if (open === -1) return null;
  let depth = 0;
  for (let i = open; i < source.length; i += 1) {
    const ch = source[i];
    if (ch === "{") depth += 1;
    else if (ch === "}") {
      depth -= 1;
      if (depth === 0) return source.slice(open + 1, i);
    }
  }
  return null;
}

/**
 * Whether this handler REFUSES a caller with no session, or merely reads one if
 * it happens to be there.
 */
function sessionRequirement(body, source) {
  if (!body) return "unknown";
  // The dashboard's routes authenticate through requireAdminSession, not
  // getSession, and refuse by throwing rather than by an if. Treating them as
  // sessionless would say the admin API is open, which it emphatically is not.
  if (AUTH_MARKERS.some(({ marker }) => marker !== "auth.api.getSession" && body.includes(marker))) return "required";
  if (!body.includes("getSession")) {
    // The check may live in a helper defined at the top of the same file —
    // app/api/articles/[id]/route.ts does exactly that, returning either
    // { response } or { session, post }. Reporting "none" there would say the
    // article delete endpoint is open, which would be a frightening and false
    // line in a document three platforms are built from.
    return AUTH_MARKERS.some(({ marker }) => source.includes(marker)) ? "required-via-helper" : "none";
  }
  // `if (!session) return ... 401` — the shape every route in this app uses.
  if (/if\s*\(\s*!\s*session\s*\)/.test(body)) return "required";
  if (/session\s*\?\s*\./.test(body) || /session\s*\?\?/.test(body)) return "optional";
  return "required";
}

export function extractRoutes(webRoot) {
  const apiRoot = join(webRoot, "src", "app", "api");
  const runtimeAllowlist = readPublicAllowlist(webRoot);
  const architectureAllowlist = readArchitectureAllowlist(webRoot);

  const routes = [];

  for (const file of walk(apiRoot)) {
    if (!/[/\\]route\.tsx?$/.test(file)) continue;
    const source = readFileSync(file, "utf8");
    const repoRelative = relative(join(webRoot, "..", ".."), file);
    // check-architecture.mjs lists its allowlist relative to src/, not to the
    // app root — "app/api/health/route.ts". Comparing the src-prefixed path
    // against it matches nothing, silently, and every deliberately-public route
    // looks unlisted.
    const webRelative = relative(join(webRoot, "src"), file).split(sep).join("/");
    const path = servedPath(apiRoot, file);

    const methods = METHODS.filter((method) =>
      new RegExp(`export\\s+(?:async\\s+)?function\\s+${method}\\b`).test(source) ||
      new RegExp(`export\\s+const\\s+${method}\\s*[:=]`).test(source),
    );

    const authHit = AUTH_MARKERS.find(({ marker }) => source.includes(marker));
    const publicByPrefix = [...runtimeAllowlist].some((prefix) =>
      prefix.endsWith("/") ? path.startsWith(prefix.slice(0, -1)) : path === prefix,
    );

    const statusCodes = [...new Set([...source.matchAll(/status:\s*(\d{3})/g)].map((m) => Number(m[1])))].sort();

    // proxy.ts gates /api for a signed-in-but-unverified account with a JSON
    // 403 — never a redirect, because a fetch() follows a 302 and parses the
    // login page as JSON. It applies to everything not on the runtime
    // allowlist, and a native client meets it exactly as a browser does.
    const emailVerificationGate = !publicByPrefix && !runtimeAllowlist.has(path);

    const perMethod = Object.fromEntries(
      methods.map((method) => {
        const body = handlerBody(source, method);
        const requirement = sessionRequirement(body, source);
        return [method, {
          session: requirement,
          // A handler that only reads an optional session answers a signed-out
          // caller, whatever the file around it does.
          reachableSignedOut: requirement === "none" || requirement === "optional",
          statusCodes: body
            ? [...new Set([...body.matchAll(/status:\s*(\d{3})/g)].map((m) => Number(m[1])))].sort()
            : [],
        }];
      }),
    );

    routes.push({
      path,
      file: repoRelative.split(sep).join("/"),
      methods,
      perMethod,
      emailVerificationGate,
      pathParams: [...path.matchAll(/\[(\.{3})?([^\]]+)\]/g)].map((m) => (m[1] ? `...${m[2]}` : m[2])),
      auth: authHit ? authHit.auth : publicByPrefix || architectureAllowlist.has(webRelative) ? "public" : "unknown",
      authMarker: authHit ? authHit.marker : null,
      authNote: authHit ? authHit.note : null,
      onRuntimeAllowlist: publicByPrefix,
      onArchitectureAllowlist: architectureAllowlist.has(webRelative),
      rateLimited: source.includes("rate-limit") || source.includes("rateLimit"),
      readsSearchParams: source.includes("searchParams"),
      readsBody: /req(uest)?\.(json|formData|text|arrayBuffer)\(/.test(source),
      streams: source.includes("ReadableStream") || source.includes("text/event-stream"),
      usesRedis: source.includes("@/server/redis") || source.includes("message-events"),
      statusCodes,
      exportedRuntime: /export\s+const\s+runtime\s*=\s*"([^"]+)"/.exec(source)?.[1] ?? null,
      exportedDynamic: /export\s+const\s+dynamic\s*=\s*"([^"]+)"/.exec(source)?.[1] ?? null,
    });
  }

  routes.sort((a, b) => a.path.localeCompare(b.path));

  return {
    routes,
    totals: {
      files: routes.length,
      operations: routes.reduce((n, r) => n + r.methods.length, 0),
      byMethod: METHODS.reduce((acc, method) => {
        const count = routes.filter((r) => r.methods.includes(method)).length;
        if (count) acc[method] = count;
        return acc;
      }, {}),
      byAuth: routes.reduce((acc, r) => {
        acc[r.auth] = (acc[r.auth] ?? 0) + 1;
        return acc;
      }, {}),
    },
  };
}

/** `POST /api/articles/[id]/publish` — the key an operation is documented under. */
export function operationKey(method, path) {
  return `${method} ${path}`;
}

export function listOperations(routes) {
  return routes.flatMap((route) => route.methods.map((method) => operationKey(method, route.path)));
}
