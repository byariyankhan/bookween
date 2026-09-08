/**
 * A small CSS reader, sufficient for a stylesheet this project owns.
 *
 * Deliberately not a dependency. This runs in the deploy pipeline's `checks`
 * job, which executes BEFORE `pnpm install` — the same slot
 * scripts/check-architecture.mjs already occupies. A token check that can only
 * run after an install is a token check that gets skipped when the install is
 * the thing that broke.
 *
 * It does one job: turn a stylesheet into a flat list of
 * `{ selector, property, value, comment }`, with the comment that sat directly
 * above a declaration attached to it. Those comments are the reasoning behind
 * the numbers — globals.css explains why the article column is 680px and not
 * the 800 the Figma frame drew — and a token file that drops them turns a
 * decision back into a magic number.
 */

/**
 * Strips comments while recording where each one was, so a later pass can ask
 * "what comment preceded byte N".
 */
function extractComments(css) {
  const comments = [];
  let out = "";
  let i = 0;
  while (i < css.length) {
    if (css[i] === "/" && css[i + 1] === "*") {
      const end = css.indexOf("*/", i + 2);
      const stop = end === -1 ? css.length : end + 2;
      comments.push({ at: out.length, text: css.slice(i + 2, end === -1 ? css.length : end) });
      i = stop;
      continue;
    }
    // A string literal can contain /* — content: "/*" is legal CSS.
    if (css[i] === '"' || css[i] === "'") {
      const quote = css[i];
      let j = i + 1;
      while (j < css.length && css[j] !== quote) j += css[j] === "\\" ? 2 : 1;
      out += css.slice(i, j + 1);
      i = j + 1;
      continue;
    }
    out += css[i];
    i += 1;
  }
  return { stripped: out, comments };
}

function tidyComment(text) {
  return text
    .split("\n")
    .map((line) => line.replace(/^\s*\*?\s?/, "").trimEnd())
    .join("\n")
    .trim();
}

/**
 * Walks blocks by brace matching. Returns every rule as
 * `{ selector, parents, body, start }` where `parents` holds the at-rules it
 * is nested inside (`@media (max-width: 767px)`, `@layer components`), because
 * a declaration means something different inside one.
 */
function readRules(css) {
  const rules = [];
  const stack = [];
  let buffer = "";
  let i = 0;

  while (i < css.length) {
    const ch = css[i];

    if (ch === '"' || ch === "'") {
      const quote = ch;
      let j = i + 1;
      while (j < css.length && css[j] !== quote) j += css[j] === "\\" ? 2 : 1;
      buffer += css.slice(i, j + 1);
      i = j + 1;
      continue;
    }

    if (ch === "{") {
      const selector = buffer.trim();
      buffer = "";
      stack.push({ selector, start: i + 1 });
      i += 1;
      continue;
    }

    // A top-level statement (`@import "tailwindcss";`) is not part of the next
    // rule's selector. Without this the first :root block is named
    // `@import "tailwindcss"; :root` and every token in it is missed —
    // silently, which is the only kind of bug this file can have.
    if (ch === ";") {
      buffer = "";
      i += 1;
      continue;
    }

    if (ch === "}") {
      const frame = stack.pop();
      if (frame) {
        rules.push({
          selector: frame.selector,
          parents: stack.map((f) => f.selector),
          body: css.slice(frame.start, i),
          start: frame.start,
        });
      }
      buffer = "";
      i += 1;
      continue;
    }

    buffer += ch;
    i += 1;
  }

  return rules;
}

/**
 * Splits a rule body into declarations, ignoring anything inside a nested
 * block (a `@media` inside `@layer`, a nested rule) — those arrive as their
 * own entries from readRules.
 */
/**
 * Removes nested blocks from a rule body so only its own declarations remain.
 *
 * `bg-accent/10` compiles to a background-color PLUS an `@supports` block
 * carrying the color-mix version. Without this, the whole @supports block is
 * swallowed as one malformed declaration whose property is
 * `@supports (color` — and the token file grows an entry that is not a CSS
 * property at all. The nested block still arrives separately from readRules,
 * with its parent chain intact, so nothing is lost by cutting it here.
 */
function stripNestedBlocks(body) {
  let out = "";
  let depth = 0;
  let pending = "";
  for (let i = 0; i < body.length; i += 1) {
    const ch = body[i];
    if (ch === "{") {
      if (depth === 0) {
        // Drop the preamble that introduced this block (`@supports (...)`,
        // a nested selector) along with the block itself.
        const cut = Math.max(pending.lastIndexOf(";"), pending.lastIndexOf("}"));
        out = out.slice(0, out.length - (pending.length - cut - 1));
        pending = "";
      }
      depth += 1;
      continue;
    }
    if (ch === "}") {
      depth -= 1;
      if (depth < 0) depth = 0;
      continue;
    }
    if (depth > 0) continue;
    out += ch;
    pending = ch === ";" ? "" : pending + ch;
  }
  return out;
}

function readDeclarations(body, bodyStart) {
  const declarations = [];
  let depth = 0;
  let buffer = "";
  let bufferStart = bodyStart;

  const flush = (at) => {
    const text = buffer.trim();
    buffer = "";
    if (!text || depth > 0) {
      bufferStart = at;
      return;
    }
    const colon = text.indexOf(":");
    if (colon === -1) {
      bufferStart = at;
      return;
    }
    declarations.push({
      property: text.slice(0, colon).trim(),
      value: text.slice(colon + 1).trim(),
      start: bufferStart,
    });
    bufferStart = at;
  };

  for (let i = 0; i < body.length; i += 1) {
    const ch = body[i];
    if (ch === "(" || ch === "[") depth += 1;
    else if (ch === ")" || ch === "]") depth -= 1;
    else if (ch === "{") depth += 1;
    else if (ch === "}") depth -= 1;

    if (ch === ";" && depth === 0) {
      flush(bodyStart + i + 1);
      continue;
    }
    if (buffer === "" && /\s/.test(ch)) {
      bufferStart = bodyStart + i + 1;
      continue;
    }
    buffer += ch;
  }
  flush(bodyStart + body.length);

  return declarations;
}

/**
 * Parses a stylesheet into declarations with their selector context and the
 * comment that introduced them.
 */
export function parseStylesheet(source) {
  const { stripped, comments } = extractComments(source);
  const rules = readRules(stripped);

  const commentBefore = (offset) => {
    let best = null;
    for (const c of comments) {
      if (c.at > offset) break;
      best = c;
    }
    if (!best) return "";
    // Only claim the comment when nothing but whitespace separates the two;
    // otherwise it belongs to whatever sat between them.
    const between = stripped.slice(best.at, offset);
    return /^\s*$/.test(between) ? tidyComment(best.text) : "";
  };

  const declarations = [];
  for (const rule of rules) {
    if (rule.selector.startsWith("@keyframes")) continue;
    for (const decl of readDeclarations(stripNestedBlocks(rule.body), rule.start)) {
      declarations.push({
        selector: rule.selector,
        parents: rule.parents,
        property: decl.property,
        value: decl.value,
        comment: commentBefore(decl.start),
      });
    }
  }

  return { declarations, rules };
}

/** Every `@keyframes` block, with its steps — the app has to reproduce these. */
export function parseKeyframes(source) {
  const { stripped } = extractComments(source);
  const rules = readRules(stripped);
  const frames = [];
  for (const rule of rules) {
    if (!rule.selector.startsWith("@keyframes")) continue;
    const name = rule.selector.replace("@keyframes", "").trim();
    const steps = [];
    for (const inner of rules) {
      if (!inner.parents.includes(rule.selector)) continue;
      steps.push({
        offset: inner.selector.trim(),
        declarations: readDeclarations(inner.body, inner.start).map((d) => ({
          property: d.property,
          value: d.value,
        })),
      });
    }
    frames.push({ name, steps });
  }
  return frames;
}

/**
 * Resolves `var(--x)` chains against a map of custom properties.
 * Returns the literal value, and the chain it walked to get there, so the
 * generated file can show `bone -> raised -> #272727` rather than pretending
 * the alias was never written.
 */

/**
 * Splits `var(--name, fallback)` into its two halves.
 *
 * A regex cannot do this: the fallback is itself often a var() —
 * `var(--tw-leading, var(--text-sm--line-height))` — so any `[^)]*` capture
 * stops at the inner closing paren and the whole match fails. That failure is
 * silent, and its symptom is a line-height that never resolves to a number,
 * which is exactly the kind of hole a native port would fill by guessing.
 */
function splitVar(text) {
  if (!text.startsWith("var(") || !text.endsWith(")")) return null;
  let depth = 0;
  for (let i = 0; i < text.length; i += 1) {
    if (text[i] === "(") depth += 1;
    else if (text[i] === ")") {
      depth -= 1;
      if (depth === 0 && i !== text.length - 1) return null; // var(a) var(b)
    }
  }
  const body = text.slice(4, -1);
  let commaDepth = 0;
  for (let i = 0; i < body.length; i += 1) {
    if (body[i] === "(") commaDepth += 1;
    else if (body[i] === ")") commaDepth -= 1;
    else if (body[i] === "," && commaDepth === 0) {
      const name = body.slice(0, i).trim();
      if (!name.startsWith("--")) return null;
      return [text, name, body.slice(i + 1).trim()];
    }
  }
  const name = body.trim();
  return name.startsWith("--") ? [text, name, undefined] : null;
}

export function resolveVar(value, table, seen = new Set()) {
  const match = splitVar(value.trim());
  if (!match) return { value: value.trim(), chain: [] };
  const name = match[1];
  if (seen.has(name)) return { value: value.trim(), chain: [], cycle: true };
  seen.add(name);
  const next = table.get(name);
  if (next === undefined) {
    const fallback = match[2];
    if (fallback === undefined) return { value: value.trim(), chain: [name], unresolved: true };
    // The fallback is frequently another var() —
    // `var(--tw-leading, var(--text-sm--line-height))`. Recursing is what the
    // browser does; returning the fallback text unexamined leaves a line-height
    // that never becomes a number.
    const deeper = resolveVar(fallback.trim(), table, seen);
    return { value: deeper.value, chain: [name, ...deeper.chain], unresolved: deeper.unresolved };
  }
  const deeper = resolveVar(next, table, seen);
  return { value: deeper.value, chain: [name, ...deeper.chain], cycle: deeper.cycle };
}

/**
 * The `initial-value` of every `@property` in a stylesheet.
 *
 * Tailwind composes shadows, borders and transforms out of registered custom
 * properties — `box-shadow: var(--tw-shadow), var(--tw-ring-shadow), ...` —
 * and declares each one's resting value in an `@property` block rather than in
 * `:root`. Without reading those, a quarter of the shadow and border-style
 * declarations in this app resolve to nothing.
 */
export function parsePropertyDefaults(source) {
  const { stripped } = extractComments(source);
  const rules = readRules(stripped);
  const defaults = new Map();
  for (const rule of rules) {
    const match = /^@property\s+(--[a-zA-Z0-9-]+)$/.exec(rule.selector.trim());
    if (!match) continue;
    for (const decl of readDeclarations(rule.body, rule.start)) {
      if (decl.property === "initial-value") defaults.set(match[1], decl.value);
    }
  }
  return defaults;
}
