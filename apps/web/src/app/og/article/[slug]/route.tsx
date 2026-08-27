import { ImageResponse } from "next/og";
import { db } from "@/server/db/client";
import { isRenderableInOgCard, ogFonts } from "@/server/og-fonts";
import { getVerificationCategory } from "@/server/verification-categories";

export const dynamic = "force-dynamic";

// The share card for an article that has no cover image of its own. Before
// this, those articles were shared with no image at all — generateMetadata
// replaces the whole openGraph object, so the site-wide fallback never
// applied to them.
//
// Only reached when the article genuinely has no cover AND its language is
// one the bundled fonts cover (see og-fonts.ts). A card of empty boxes would
// be worse than the brand image, so that case never gets here.

const WIDTH = 1200;
const HEIGHT = 630;

// The brand's own colours, the same ones site.webmanifest declares.
// The real token values, not the palette they were written against. The
// dark ramp went neutral in the 01 pass and these did not follow, so every
// shared link's preview card was blue-black with blue-grey text while the
// site it links to is neutral near-black. Literal hexes rather than CSS
// variables because Satori renders this outside the document — there is no
// stylesheet here to read them from.
const BACKGROUND = "#060608"; // --color-canvas
const ACCENT = "#0f6b57"; // --color-accent
const TEXT = "#edeee9"; // --color-text
const MUTED = "#b0b0b6"; // --color-text-secondary

// Long titles are shortened rather than shrunk: past a point smaller text is
// unreadable at the size these cards are actually displayed.
function fit(title: string): string {
  const trimmed = title.trim();
  return trimmed.length > 120 ? `${trimmed.slice(0, 119).trimEnd()}…` : trimmed;
}

export async function GET(_request: Request, { params }: RouteContext<"/og/article/[slug]">) {
  const { slug } = await params;

  const post = await db
    .selectFrom("post")
    .innerJoin("user", "user.id", "post.authorId")
    .leftJoin("profile", "profile.userId", "user.id")
    .select([
      "post.title as title",
      "post.language as language",
      "user.name as authorName",
      "profile.verifiedCategory as badgeSlug",
    ])
    .where("post.slug", "=", slug)
    .where("post.publishedAt", "is not", null)
    .executeTakeFirst();

  if (!post) return new Response("Not found", { status: 404 });

  const category = post.badgeSlug ? await getVerificationCategory(post.badgeSlug) : null;
  const badgeLabel = category?.publicLabel ?? (post.badgeSlug ? "Verified Publisher" : null);

  // Checked against the strings actually about to be drawn — title, author
  // and badge — not against the declared language. The metadata should have
  // decided the same way and never linked here; this is the backstop that
  // keeps a mis-shaped card from ever being served.
  if (!isRenderableInOgCard(post.title, post.authorName, badgeLabel)) {
    return new Response("Not found", { status: 404 });
  }

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: BACKGROUND,
          padding: "64px 72px",
          fontFamily: "Inter",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: 12,
              background: ACCENT,
              display: "flex",
            }}
          />
          <div style={{ fontSize: 30, color: TEXT, letterSpacing: -0.5 }}>Bookween</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
          <div
            style={{
              fontSize: 62,
              lineHeight: 1.15,
              color: TEXT,
              letterSpacing: -1,
              // Bengali sits lower than Latin; without room the descenders
              // of যা / ্য get clipped by the box.
              paddingBottom: 8,
            }}
          >
            {fit(post.title)}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 28 }}>
            <div style={{ color: MUTED }}>{post.authorName}</div>
            {badgeLabel ? (
              <>
                <div style={{ color: MUTED }}>·</div>
                <div style={{ color: ACCENT }}>{badgeLabel}</div>
              </>
            ) : null}
          </div>
        </div>
      </div>
    ),
    { width: WIDTH, height: HEIGHT, fonts: await ogFonts() },
  );
}
