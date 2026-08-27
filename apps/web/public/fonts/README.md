# Fonts bundled for generated OG images

These are read at runtime by `src/app/og/article/[slug]/route.tsx`. They are
NOT the site's web fonts — the site loads those through `next/font`. Satori
(what `next/og` renders with) cannot use woff2, so these are TTF.

| File | Source | Licence |
|---|---|---|
| `Inter-Bold.ttf` | Google Fonts (Inter, weight 700) | SIL Open Font License 1.1 |

`OFL.txt` is the licence it is released under, included because the OFL
requires it to travel with the font.

Inter covers Latin, Latin Extended, Greek and Cyrillic. There is deliberately
no Bengali font here, and adding one would not help: satori does no complex
text shaping, so Bengali renders with every glyph present and the pre-base
vowels left where they were typed — "মহাদেশ" comes out "মহাদশে". A card that
is subtly wrong in the reader's own language is worse than a generic image,
so `og-fonts.ts` checks the characters about to be drawn and those articles
fall back to their cover or the brand image instead.

Making Bengali work would mean a renderer that shapes text (a headless
browser, or resvg with HarfBuzz), not another font.
