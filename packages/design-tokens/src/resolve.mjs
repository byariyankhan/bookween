/**
 * Turns compiled CSS into literal numbers.
 *
 * The compiled stylesheet is full of indirection: `gap: calc(var(--spacing) *
 * 3)`, `font-size: var(--text-sm)`, `--color-bone: var(--color-raised)`. A
 * phone cannot follow a var(), so every one has to be walked to the number at
 * the end of it — and walked HERE, once, in a program, rather than by a person
 * reading CSS and typing the answer into Kotlin.
 *
 * That is not a hypothetical failure. apps/web/src/app/og/article/[slug]/route.tsx
 * carries a colour commented as --color-canvas whose value stopped matching
 * globals.css when the palette was re-based on black. One file, one hand-copied
 * hex, already wrong. Two more platforms would be two more chances.
 *
 * Where a value genuinely cannot be reduced to a number — `calc(100% - 2px)`
 * depends on a parent this program never sees — it is kept symbolic and marked
 * `exact: false`, and the generated files say so. An honest "you must decide
 * this on the layout" beats a number that is quietly wrong.
 */

import { parsePropertyDefaults, parseStylesheet, resolveVar } from "./css.mjs";

/**
 * The root font size. globals.css assumes 16 and says so out loud: the comment
 * on --breakpoint-wide reads "90rem is exactly 1440 at the default root size".
 * Nothing in the app changes html { font-size }, so 16 it is — recorded as a
 * constant rather than sprinkled through the file, because if it ever moves,
 * every rem in both apps moves with it.
 */
export const ROOT_FONT_SIZE_PX = 16;

const NUMBER_WITH_UNIT = /^([+-]?(?:\d+\.?\d*|\.\d+))([a-z%]*)$/i;

function unitOf(value) {
  const match = NUMBER_WITH_UNIT.exec(value.trim());
  return match ? { n: parseFloat(match[1]), unit: match[2].toLowerCase() } : null;
}

/** CSS arithmetic, with CSS's rules about which unit combinations are legal. */
function combine(a, op, b) {
  if (op === "*") {
    if (a.unit && b.unit) return null; // px * px is not a length
    return { n: a.n * b.n, unit: a.unit || b.unit };
  }
  if (op === "/") {
    if (b.unit) return null; // dividing by a length is not a length
    if (b.n === 0) return null;
    return { n: a.n / b.n, unit: a.unit };
  }
  const sum = op === "+" ? a.n + b.n : a.n - b.n;
  if (a.unit === b.unit) return { n: sum, unit: a.unit };
  if (a.n === 0) return { n: op === "+" ? b.n : -b.n, unit: b.unit };
  if (b.n === 0) return { n: a.n, unit: a.unit };
  return null; // mixing px and % is exactly the case that must stay symbolic
}

/** Shunting-yard over a calc() body. Returns null the moment it cannot be sure. */
function evaluateExpression(source) {
  const tokens = source.match(/\(|\)|[+\-*/]|[^\s()+*/]+|\//g);
  if (!tokens) return null;

  const values = [];
  const operators = [];
  const precedence = { "+": 1, "-": 1, "*": 2, "/": 2 };

  const apply = () => {
    const op = operators.pop();
    const b = values.pop();
    const a = values.pop();
    if (!a || !b || !op) return false;
    const result = combine(a, op, b);
    if (!result) return false;
    values.push(result);
    return true;
  };

  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (token === "(") {
      operators.push(token);
      continue;
    }
    if (token === ")") {
      while (operators.length && operators[operators.length - 1] !== "(") {
        if (!apply()) return null;
      }
      if (operators.pop() !== "(") return null;
      continue;
    }
    if (token in precedence) {
      // A leading minus is a sign, not an operator: calc(-1 * 2).
      const previous = tokens[i - 1];
      if ((token === "-" || token === "+") && (i === 0 || previous === "(" || previous in precedence)) {
        const next = tokens[i + 1];
        const parsed = next && unitOf(next);
        if (!parsed) return null;
        values.push({ n: token === "-" ? -parsed.n : parsed.n, unit: parsed.unit });
        i += 1;
        continue;
      }
      while (operators.length && operators[operators.length - 1] !== "(" && precedence[operators[operators.length - 1]] >= precedence[token]) {
        if (!apply()) return null;
      }
      operators.push(token);
      continue;
    }
    const parsed = unitOf(token);
    if (!parsed) return null;
    values.push(parsed);
  }

  while (operators.length) {
    if (!apply()) return null;
  }
  return values.length === 1 ? values[0] : null;
}

function formatNumber(n) {
  const rounded = Math.round(n * 1e6) / 1e6;
  return String(rounded);
}

/**
 * Expands every var() in a value against the token table, repeatedly, so a
 * chain (bone -> raised -> #272727) resolves in one call.
 */
function expandVars(value, table, depth = 0) {
  if (depth > 24 || !value.includes("var(")) return value;
  let out = "";
  let i = 0;
  while (i < value.length) {
    if (value.startsWith("var(", i)) {
      let depthCount = 0;
      let j = i + 3;
      for (; j < value.length; j += 1) {
        if (value[j] === "(") depthCount += 1;
        else if (value[j] === ")") {
          depthCount -= 1;
          if (depthCount === 0) break;
        }
      }
      const inner = value.slice(i, j + 1);
      const resolved = resolveVar(inner, table);
      out += resolved.unresolved && resolved.value === inner ? inner : resolved.value;
      i = j + 1;
      continue;
    }
    out += value[i];
    i += 1;
  }
  return expandVars(out, table, depth + 1);
}

/**
 * Reduces a CSS value to a literal.
 * Returns `{ css, px, unit, exact }` — `px` is null whenever the value is not a
 * single length, which the generated files must not paper over.
 */
export function reduce(value, table) {
  const expanded = expandVars(String(value).trim(), table);

  // calc() may appear nested or repeated; evaluate each occurrence.
  let text = expanded;
  let guard = 0;
  while (text.includes("calc(") && guard < 12) {
    guard += 1;
    const start = text.indexOf("calc(");
    let depth = 0;
    let end = start + 4;
    for (; end < text.length; end += 1) {
      if (text[end] === "(") depth += 1;
      else if (text[end] === ")") {
        depth -= 1;
        if (depth === 0) break;
      }
    }
    const body = text.slice(start + 5, end);
    const evaluated = evaluateExpression(body);
    if (!evaluated) break;
    text = text.slice(0, start) + formatNumber(evaluated.n) + evaluated.unit + text.slice(end + 1);
  }

  const single = unitOf(text);
  if (single) {
    // `rem` is relative to the root, which is known. `em` is relative to the
    // ELEMENT's own font size, which is not — `tracking-[-0.01em]` is -0.3px on
    // a 30px heading and -0.13px on a 13px label. Converting it here through 16
    // would hard-code the wrong number into both apps, so em keeps its unit and
    // the platform applies it against the real font size.
    const px =
      single.unit === "px" ? single.n
      : single.unit === "rem" ? single.n * ROOT_FONT_SIZE_PX
      : single.unit === "pt" ? (single.n * 96) / 72
      : null;
    return {
      css: text,
      px: px === null ? null : Math.round(px * 1e6) / 1e6,
      unit: single.unit || "number",
      number: single.n,
      exact: true,
    };
  }

  // `rounded-full` compiles to `calc(infinity * 1px)`. It is not a number and
  // must not be dropped: on both platforms it means a fully rounded end, which
  // is a shape (CircleShape / a 50% corner), not a large radius. Naming it here
  // is what stops it disappearing between "not a length" and "not reported".
  if (/\binfinity\b/.test(text)) {
    return { css: text, px: null, unit: "infinity", number: null, exact: true };
  }

  return {
    css: text,
    px: null,
    unit: null,
    number: null,
    exact: !text.includes("var(") && !text.includes("calc("),
  };
}

/**
 * Builds the custom-property table from compiled CSS.
 *
 * The self-reference skip is load-bearing. Tailwind's `@theme inline` emits
 * `--color-canvas: var(--color-canvas)` inside `@layer theme`, and the author's
 * own unlayered `:root { --color-canvas: #0f0f0f }` beats it because unlayered
 * styles outrank layered ones. Read naively that pair is a cycle and every
 * colour in the app resolves to nothing.
 */
export function buildTokenTable(css) {
  const { declarations } = parseStylesheet(css);
  const table = new Map();
  const origin = new Map();

  // Seed with @property initial values first, so a real :root declaration
  // still overwrites them: an initial value is the resting state, not the
  // author's intent.
  for (const [name, value] of parsePropertyDefaults(css)) table.set(name, value);

  for (const declaration of declarations) {
    if (!declaration.property.startsWith("--")) continue;
    const selector = declaration.selector.replace(/\s+/g, " ").trim();
    // Tailwind's own theme.css declares its defaults inside `@theme`, not
    // `:root`. Reading it is the only way to know which Tailwind names this app
    // overrides — and that list is the single most dangerous thing to get wrong
    // when porting, because `rounded-xl` means 12px everywhere on the internet
    // and 20px here.
    if (!/(^|,\s*)(:root|:host|html)\b/.test(selector) && !/^@theme\b/.test(selector)) continue;
    if (declaration.value.trim() === `var(${declaration.property})`) continue;
    table.set(declaration.property, declaration.value.trim());
    origin.set(declaration.property, { selector, comment: declaration.comment });
  }

  return { table, origin, declarations };
}

/** Every utility class in the compiled sheet, with its declarations reduced. */
export function resolveUtilities(css, table) {
  const { declarations } = parseStylesheet(css);
  const utilities = new Map();

  for (const declaration of declarations) {
    const chain = [declaration.selector.trim(), ...declaration.parents.map((p) => p.trim())];
    if (!chain.includes("@layer utilities")) continue;

    // The class may be the declaration's own selector, or an ancestor of it:
    // `bg-accent/10` compiles to a flat fallback PLUS an @supports block, and
    // the @supports block holds the value every current browser actually uses.
    // Missing it records every /alpha utility in the app at full opacity —
    // 230 occurrences rendering as solid colour in both native apps.
    const classSelector = chain.find((part) => part.startsWith("."));
    if (!classSelector) continue;

    const className = classSelector.slice(1).replace(/\\/g, "");
    const conditions = chain.filter((part) => part.startsWith("@") && part !== "@layer utilities");

    const entry = utilities.get(className) || { className, declarations: [] };
    entry.declarations.push({
      property: declaration.property,
      value: declaration.value,
      conditions,
      ...reduce(declaration.value, table),
    });
    utilities.set(className, entry);
  }

  return [...utilities.values()].sort((a, b) => a.className.localeCompare(b.className));
}
