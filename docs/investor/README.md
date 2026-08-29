# Investor and product briefs

Four documents, built from HTML so they can be edited in a text editor and
re-rendered identically.

- `en.html` → `Bookween-Investor-Brief-EN.pdf` — international only
- `bn.html` → `Bookween-Investor-Brief-BN.pdf` — Bangladesh **and** international
- `product-brief-en.html` → `Bookween-Product-Brief-EN.pdf` — a 6-page condensation
  of the English brief, for sending to a professional contact and asking for
  honest product feedback
- `product-brief-bn.html` → `Bookween-Product-Brief-BN.pdf` — the same document in
  Bengali

All four are complete. There are no blanks left to fill: the yellow `.fill`
placeholder style still exists in `style.css`, but nothing uses it.

## Rebuild

    node docs/investor/build.js

`build.js` requires `playwright-core` and the container's Chromium at
`/opt/pw-browsers/chromium`. If `playwright-core` is not resolvable from this
directory, run it with the module path of an install that has it, e.g.

    NODE_PATH=/tmp/pw/node_modules node docs/investor/build.js

The script prints the font faces each page actually loaded — if that list is
empty the PDF has silently fallen back to system fonts and should not be sent.
Fonts are vendored in `fonts/` and referenced from `fonts.css` deliberately, so
the documents render identically with no network and cannot change because a
font CDN rotated a URL.

## The product brief is not a pitch

`product-brief-en.html` exists to get feedback, not money. It carries the same
facts as the investor brief and the same visual design, but it never asks the
reader to invest, it closes on questions rather than an ask, and the one line
that leaves a door open — *"I'm also open to conversations with people who see
a meaningful way they could contribute to Bookween's next stage"* — is
deliberately the quietest sentence on the page. Keep it that way. If an edit
makes that document read as a fundraising document, it has stopped doing its
job.

Both product briefs run slightly tighter type metrics than the investor briefs
(10pt body in English, 9.8pt in Bengali, smaller section spacing) purely to hold
the page count at six; the typeface, colour and structure are unchanged, and
`style.css` is not touched — the overrides live in a `<style>` block in each of
those two files. The Bengali version also carries a deliberate `pb` page break
before its closing section, so the questions land on a clean final page instead
of pushing the footer onto a page of its own.

## How market numbers are handled

Every market figure carries a visible source in the table beside it. The rules
the documents follow, and which any edit must keep:

- **Accounts and subscriptions are never presented as people.** BTRC's 135.94 m
  internet subscriptions and Bangladesh Bank's 256.97 m MFS accounts are
  labelled in the table as counts of connections and accounts, not users. The
  unique-user figure is DataReportal's 82.8 m.
- **Percentages from different datasets are never multiplied into a headline.**
  The international section states this explicitly and declines to give a
  serviceable market size until the target countries are chosen.
- **Assumptions are labelled as assumptions.** The 10% paid-content conversion
  proxy and the 1% penetration figure are planning assumptions in warning
  boxes, not observed Bangladesh data — there is no strong Bangladesh-wide
  source for paid written content, and the documents say so.
- **Derived figures show their arithmetic**, so each step can be challenged
  separately rather than being taken on trust.

## Three things stated as unfinished, on purpose

1. **No payment provider is connected.** Both documents say so plainly. It is
   the largest single item the raise funds, and hiding it would be found in
   the first technical diligence call.
2. **The Bookween Pro revenue split is recommended, not decided.** The
   documents propose a pool weighted by qualified reading time and label it a
   proposal. Lock the real split before a term sheet, then update both files —
   including the $18.60 blended platform revenue per paying reader, which is
   derived from it and feeds the market section.
3. **The raise is not stated.** Amount, instrument and runway are a founder
   decision and are deliberately absent rather than guessed. There is no
   traction row: nothing has launched commercially, and code lines, endpoints,
   tests, screens and deploy counts are product evidence, not traction.

## Rule this content follows

Nothing in either document reports revenue, users or growth that has not
happened. Every product and technology claim is checkable in the running
application or in this repository — the counts in section 04 / ০৪ were taken
from the codebase itself, not estimated.
