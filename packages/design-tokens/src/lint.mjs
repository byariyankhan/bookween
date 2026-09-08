/**
 * Structural checks on the generated Kotlin and Swift.
 *
 * There is no Kotlin or Swift toolchain in this environment, so these files
 * cannot be compiled here — and a generated file that does not compile is
 * discovered by the first Android developer to open the project, which is a
 * bad first impression for a package whose whole claim is that it is
 * trustworthy.
 *
 * These checks are not a compiler and do not pretend to be one. They catch the
 * failures a GENERATOR actually produces: an unbalanced brace from a bad
 * template, two constants that collapsed to the same name, an identifier that
 * is not a legal identifier, an unterminated comment, a value that came out as
 * "undefined" or "NaN" because something upstream returned nothing.
 */

const KOTLIN_IDENTIFIER = /^[A-Za-z_][A-Za-z0-9_]*$/;
const SWIFT_IDENTIFIER = /^[A-Za-z_][A-Za-z0-9_]*$/;

function stripComments(source) {
  // Line comments only — the generators emit no block comments, and stripping
  // block comments naively would eat a URL's "//" inside a string.
  return source
    .split("\n")
    .map((line) => {
      const inString = /"/.test(line);
      if (!inString) return line.replace(/\/\/.*$/, "");
      // Keep the line whole when a quote is present; the brace counter below
      // is only interested in structure, and a comment after a string literal
      // never carries a brace in these templates.
      return line;
    })
    .join("\n");
}

function checkBraces(source, name) {
  const problems = [];
  const code = stripComments(source);
  let depth = 0;
  let line = 1;
  for (let i = 0; i < code.length; i += 1) {
    const ch = code[i];
    if (ch === "\n") line += 1;
    else if (ch === "{") depth += 1;
    else if (ch === "}") {
      depth -= 1;
      if (depth < 0) {
        problems.push(`${name}: a closing brace with nothing open, line ${line}`);
        depth = 0;
      }
    }
  }
  if (depth !== 0) problems.push(`${name}: ${depth} brace(s) left open at end of file`);
  return problems;
}

/**
 * Every declaration inside one object/enum must have a distinct name.
 * Two constants that collapse to one name is the single most likely bug in a
 * generator that derives names from values.
 */
function checkDuplicateDeclarations(source, name, declarationPattern, containerPattern) {
  const problems = [];
  let container = "(file)";
  const seen = new Map();

  for (const raw of source.split("\n")) {
    const line = raw.trim();
    const containerMatch = containerPattern.exec(line);
    if (containerMatch) {
      container = containerMatch[1];
      continue;
    }
    const declaration = declarationPattern.exec(line);
    if (!declaration) continue;
    const identifier = declaration[1];
    const key = `${container}.${identifier}`;
    if (seen.has(key)) {
      problems.push(`${name}: ${container} declares "${identifier}" twice`);
    }
    seen.set(key, true);
    if (!KOTLIN_IDENTIFIER.test(identifier) || !SWIFT_IDENTIFIER.test(identifier)) {
      problems.push(`${name}: "${identifier}" in ${container} is not a legal identifier`);
    }
  }
  return { problems, declarations: seen.size };
}

/** A value that came out empty upstream and was serialised as text. */
function checkPoisonValues(source, name) {
  const problems = [];
  const lines = source.split("\n");
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (line.trimStart().startsWith("//")) continue;
    for (const poison of ["undefined", "NaN", "Infinity", "[object Object]"]) {
      if (line.includes(poison)) problems.push(`${name}: "${poison}" on line ${i + 1}: ${line.trim().slice(0, 90)}`);
    }
    // A null that reached a number. Kotlin's `null.dp` and Swift's
    // `: CGFloat = null` are both what an unreduced value looks like once it
    // has been interpolated into a template. Matched narrowly on purpose:
    // `val marginTop: Dp? = null` in ProseStyle is a legitimate optional and
    // must not be reported.
    if (/\bnull\s*\.(dp|sp|em|f\b)/.test(line) || /:\s*(CGFloat|Double|Float|Int)\s*=\s*null\b/.test(line)) {
      problems.push(`${name}: a null reached a number on line ${i + 1}: ${line.trim().slice(0, 90)}`);
    }
  }
  return problems;
}

export function lintGenerated({ kotlin, swift }) {
  const problems = [];

  problems.push(...checkBraces(kotlin, "BookweenTokens.kt"));
  problems.push(...checkBraces(swift, "BookweenTokens.swift"));
  problems.push(...checkPoisonValues(kotlin, "BookweenTokens.kt"));
  problems.push(...checkPoisonValues(swift, "BookweenTokens.swift"));

  const kotlinDeclarations = checkDuplicateDeclarations(
    kotlin,
    "BookweenTokens.kt",
    /^(?:const\s+)?val\s+([A-Za-z0-9_]+)\s*[:=]/,
    /^(?:object|data class)\s+([A-Za-z0-9_]+)/,
  );
  const swiftDeclarations = checkDuplicateDeclarations(
    swift,
    "BookweenTokens.swift",
    /^public\s+static\s+(?:let|func)\s+([A-Za-z0-9_]+)\s*[:(=]/,
    /^public\s+enum\s+([A-Za-z0-9_]+)/,
  );
  problems.push(...kotlinDeclarations.problems, ...swiftDeclarations.problems);

  if (!kotlin.includes("package com.bookween.tokens")) problems.push("BookweenTokens.kt: no package declaration");
  if (!swift.includes("import SwiftUI")) problems.push("BookweenTokens.swift: no SwiftUI import");

  return {
    problems,
    kotlinDeclarations: kotlinDeclarations.declarations,
    swiftDeclarations: swiftDeclarations.declarations,
  };
}
