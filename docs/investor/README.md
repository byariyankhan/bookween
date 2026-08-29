# Investor briefs

Two documents, one per language, built from HTML so they can be edited in a
text editor and re-rendered identically.

- `en.html` → `Bookween-Investor-Brief-EN.pdf` — international only
- `bn.html` → `Bookween-Investor-Brief-BN.pdf` — Bangladesh **and** international

## Rebuild

    node docs/investor/build.js

Renders both PDFs with the bundled Chromium. Fonts are vendored in `fonts/`
and referenced from `fonts.css` — deliberately, so the documents render
identically with no network and cannot change because a font CDN rotated a
URL.

## Before showing either document to anyone

Every field highlighted in yellow is a deliberate blank. They are market
figures, team facts and the raise itself — things that must be true and, for
market numbers, must carry a citation. **Do not fill them from memory.** An
investor who checks one figure and finds it unsourced discounts every other
number in the document.

Fields to complete:

| Where | Field |
|---|---|
| Market (both) | every input in the bottom-up table, with the named source |
| Status | team size and roles |
| Status | traction — real figures only, or delete the row |
| Status | amount, instrument, runway |
| Footer | contact name, email, phone |

## Two things stated as unfinished, on purpose

1. **No payment provider is connected.** Both documents say so plainly. It is
   the largest single item the raise funds, and hiding it would be found in
   the first technical diligence call.
2. **The Bookween Pro revenue split is recommended, not decided.** The
   documents propose a pool weighted by qualified reading time and label it a
   proposal. Lock the real split before a term sheet, then update both files.

## Rule this content follows

Nothing in either document reports revenue, users or growth that has not
happened. Every product and technology claim is checkable in the running
application or in this repository — the counts in section 03 / ০৩ were taken
from the codebase itself, not estimated.
