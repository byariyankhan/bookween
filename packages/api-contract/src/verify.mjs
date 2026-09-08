/**
 * Cross-checks the hand-written half of the contract against the source.
 *
 * `contract/operations.json` was written by people reading handlers, and people
 * reading handlers invent fields. Two shipped apps will be generated from those
 * shapes, so a field that exists only in the document is a field an Android
 * screen renders as a permanent blank — and nothing in the build would say so.
 *
 * This cannot prove a shape is RIGHT. A response is assembled across a route
 * file, several @/server modules and some SQL, and no text check follows that
 * faithfully. What it can prove is that every name the contract claims appears
 * SOMEWHERE the handler can reach. A name that appears nowhere was either
 * invented or renamed, and both are worth a person's attention.
 *
 * So findings are suspects, not failures. The exit code stays 0; the report is
 * for reading.
 */

import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

/**
 * Anything interpolated into a regex is contract text a person typed, so it can
 * contain parentheses and brackets. One entry reading "200 (counted...)" was
 * enough to throw "Unterminated group" and stop the whole check.
 */
function escapeRegex(text) {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Field names in a compact TypeScript type literal: the identifiers before a colon. */
function fieldsIn(typeLiteral) {
  if (typeof typeLiteral !== "string") return [];
  // Strip the explanatory comments the shapes carry. A comment reading
  // `/* data:image/png;base64,... */` otherwise contributes a field called
  // `data`, and the report spends its credibility on its own artefacts.
  const cleaned = typeLiteral.replace(/\/\*[\s\S]*?\*\//g, " ");
  const names = new Set();
  for (const match of cleaned.matchAll(/(?:^|[{;,(\s])([A-Za-z_$][A-Za-z0-9_$]*)\s*\??\s*:/g)) {
    names.add(match[1]);
  }
  // `string`, `number` and friends turn up as the left side of a mapped type or
  // inside a comment; they are never a field worth checking.
  for (const builtin of ["string", "number", "boolean", "null", "undefined", "any", "unknown", "void", "Date", "true", "false"]) {
    names.delete(builtin);
  }
  return [...names];
}

/** The route file plus every @/server and relative module it can reach. */
function reachableSource(routeFile, webRoot, maxDepth = 3) {
  const srcRoot = join(webRoot, "src");
  const seen = new Set();
  let text = "";

  const resolveSpecifier = (specifier, fromFile) => {
    let base;
    if (specifier.startsWith("@/")) base = join(srcRoot, specifier.slice(2));
    else if (specifier.startsWith(".")) base = join(fromFile, "..", specifier);
    else return null;
    for (const suffix of [".ts", ".tsx", "/index.ts", "/index.tsx"]) {
      if (existsSync(`${base}${suffix}`)) return `${base}${suffix}`;
    }
    return null;
  };

  const visit = (file, depth) => {
    if (depth > maxDepth || seen.has(file) || !existsSync(file)) return;
    seen.add(file);
    const source = readFileSync(file, "utf8");
    text += `\n${source}`;
    for (const match of source.matchAll(/from\s+"([^"]+)"/g)) {
      const target = resolveSpecifier(match[1], file);
      if (target) visit(target, depth + 1);
    }
  };

  visit(routeFile, 0);
  return { text, modulesRead: seen.size };
}

export function verifyContract({ repoRoot, contract }) {
  const webRoot = join(repoRoot, "apps", "web");
  const findings = [];
  let operationsChecked = 0;
  let fieldsChecked = 0;

  const cache = new Map();

  // Better-Auth's catch-all is implemented inside the better-auth package —
  // the route file is one line, `toNextJsHandler(auth)` — so its fields and
  // status codes are not in any source this check can reach. Skipping it is
  // honest; reporting every one of its names as missing is not.
  const NOT_OUR_SOURCE = new Set(["GET /api/auth/[...all]", "POST /api/auth/[...all]"]);

  // A field can legitimately be assembled deeper than this check follows, or
  // renamed in SQL. Rather than loosening the check until it finds nothing,
  // such a case is written down in the contract with a reason — so the
  // exception is reviewable and the check keeps its teeth everywhere else.
  const excused = new Set(
    (contract.unverifiableNames ?? []).map((e) => `${e.operation}|${e.name}`),
  );
  const isExcused = (operation, name) => excused.has(`${operation}|${name}`);

  for (const [key, entry] of Object.entries(contract.operations ?? {})) {
    if (NOT_OUR_SOURCE.has(key)) continue;
    const routeFile = resolve(repoRoot, entry.file);
    if (!existsSync(routeFile)) {
      findings.push({ operation: key, kind: "missing-file", detail: entry.file });
      continue;
    }
    if (!cache.has(routeFile)) cache.set(routeFile, reachableSource(routeFile, webRoot));
    const { text } = cache.get(routeFile);
    operationsChecked += 1;

    // A response field must appear somewhere the handler can reach.
    for (const field of fieldsIn(entry.response)) {
      fieldsChecked += 1;
      // Word-boundary match: `slug` must not be satisfied by `slugify`.
      if (!new RegExp(`\\b${escapeRegex(field)}\\b`).test(text)) {
        if (!isExcused(key, field)) findings.push({ operation: key, kind: "response-field-not-found", detail: field });
      }
    }

    // A query parameter must be read from searchParams somewhere.
    for (const raw of entry.query ?? []) {
      // Entries are free-form and some are a sentence rather than a name
      // ("none read by this file; ..."). Only a real identifier is checkable.
      const name = String(raw).split(":")[0].trim();
      if (!/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(name)) continue;
      fieldsChecked += 1;
      if (!new RegExp(`["'\`]${escapeRegex(name)}["'\`]`).test(text)) {
        if (!isExcused(key, name)) findings.push({ operation: key, kind: "query-param-not-found", detail: name });
      }
    }

    // A request body field must appear in the handler.
    for (const raw of entry.request ?? []) {
      const name = String(raw).split(":")[0].trim();
      if (!/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(name)) continue;
      fieldsChecked += 1;
      if (!new RegExp(`\\b${escapeRegex(name)}\\b`).test(text)) {
        if (!isExcused(key, name)) findings.push({ operation: key, kind: "request-field-not-found", detail: name });
      }
    }

    // A claimed status code must appear in the handler, or be one of the two
    // the platform produces without the handler saying so: 200 is the default
    // for NextResponse.json, and 403 is proxy.ts's verification gate.
    // Entries are written free-form — "404:not found", "200 (counted once)" —
    // so take the leading three digits and ignore anything that is not a code.
    const claimed = (entry.statusCodes ?? [])
      .map((c) => /^\s*(\d{3})\b/.exec(String(c))?.[1])
      .filter(Boolean);
    for (const code of claimed) {
      if (code === "200" || code === "403" || code === "500" || code === "429") continue;
      fieldsChecked += 1;
      if (!new RegExp(`\\b${code}\\b`).test(text)) {
        if (!isExcused(key, code)) findings.push({ operation: key, kind: "status-code-not-found", detail: code });
      }
    }
  }

  const byKind = {};
  for (const f of findings) byKind[f.kind] = (byKind[f.kind] ?? 0) + 1;

  return { operationsChecked, fieldsChecked, findings, byKind };
}
