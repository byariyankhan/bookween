# Design handoff log

Dated entries from design tools/agents (Figma agents, v0, other design assistants) describing UI/mockup work they've done, for the integration agent (Claude Code) to pick up and wire to real data. Read `docs/design/DESIGN_AGENT_RULES.md` for the rules every entry here should follow.

Newest entries at the bottom, same convention as `AI_HANDOFF.md`. Format: `## YYYY-MM-DD - <tool/agent name> - <short title>`, covering what was built, which fixture data it assumes, which fields are stand-ins for real data, new routes/files, new dependencies, and any open questions.

## 2026-08-21 - Codex - Mobile Login Form Only

Updated the shared auth layout so the decorative brand panel is hidden below the `lg` breakpoint for both login and signup. Mobile `/login` now shows only the login form; the equal two-column brand/form layout remains unchanged on desktop.

Fixture data: none. No stand-in fields, routes, or dependencies were added. Existing token classes and responsive conventions were reused.

Open question: none. Desktop keeps the existing brand panel and form split layout; this change only affects mobile visibility.

## 2026-08-21 - Codex - Auth Brand Logo Lockup

Updated the desktop auth brand panel so the Bookween line logo appears directly before the uppercase `BOOKWEEN` wordmark in one horizontal lockup. The previous standalone logo above the lowercase wordmark was removed.

Fixture data: none. No stand-in fields, routes, or dependencies were added. The existing token-colored inline SVG brand mark was reused instead of adding a Lottie runtime dependency; the provided JSON is a Lottie animation asset, but no renderer is currently installed in the project.

Open question: if the animated JSON must be used pixel-for-pixel, add and approve a Lottie renderer in a separate dependency decision. The current implementation preserves the existing line-icon language and avoids adding unnecessary package weight.

## 2026-08-21 - Codex - Specified Animated Navbar Logo

Implemented the supplied `Icon for pc.json` Lottie animation in the navbar before the existing `bookween` wordmark. The SVG renderer is constrained to `26x21px`, loops continuously, autoplays, and destroys cleanly on unmount.

The animation's stroke colors are transformed at runtime from the source dark value to the spec's warm-white RGB values. No fixture data, stand-in fields, or routes are involved.

New files/assets:
- `apps/web/src/components/navigation/animated-book-logo.tsx`
- `apps/web/public/bookween-logo.json`

New dependency: `lottie-web`, required by the supplied Lottie implementation specification.

The auth desktop brand panel remains unchanged; this implementation targets the navbar location specified in the brief.

## 2026-08-21 - Codex - Enlarged Animated Navbar Logo

Increased the navbar Lottie logo from `26x21px` to `36x30px` while preserving its proportions and loop behavior, so it has stronger visual weight beside the `bookween` wordmark.

## 2026-08-21 - Codex - Uppercase Navbar Wordmark

Increased the animated navbar logo to `44x36px` and changed the visible navbar wordmark to uppercase `BOOKWEEN`.
