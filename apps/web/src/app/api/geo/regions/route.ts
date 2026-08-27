import { NextResponse } from "next/server";
import { isCountryCode } from "@/lib/geo";
import { regionsFor } from "@/server/geo";

// The subdivisions of one country, for the second dropdown once a country
// is chosen. A route rather than a bundled list: all 4,387 of them are
// about 150KB, which is not worth shipping to a phone so someone can pick
// one of eight.
//
// No session required — this is a published standard, the same answer for
// everyone, and nothing about a reader is revealed by asking for it.
export async function GET(request: Request) {
  const country = new URL(request.url).searchParams.get("country") ?? "";

  if (!isCountryCode(country)) {
    return NextResponse.json({ error: "Unknown country." }, { status: 400 });
  }

  return NextResponse.json(
    { regions: regionsFor(country) },
    {
      // Static reference data that changes when the committed file is
      // regenerated, which is a deploy. Cached hard so the second dropdown
      // opens instantly on a slow connection.
      headers: { "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800" },
    },
  );
}
