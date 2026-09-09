import { NextResponse } from "next/server";
import { COUNTRIES } from "@/lib/geo";

// The country list, for clients that cannot import a module from this repo.
//
// The web does not need this route — lib/geo.ts imports the committed JSON
// straight into the bundle, all 12KB of it, which is cheap and always in
// step with the validator that checks the code on the way back in.
//
// A native app has no such import. Without this route the onboarding
// location step cannot be built at all on a phone: the second dropdown has
// /api/geo/regions and the first has nothing. Shipping the list inside the
// app instead would put a copy on a release cycle of its own, so a country
// added or renamed here would disagree with the app until someone shipped a
// new binary — and the server would then reject a code the app had offered.
//
// No session required, for the same reason /api/geo/regions needs none: it
// is a published standard, the same answer for everyone, and asking for it
// reveals nothing about a reader.
export async function GET() {
  return NextResponse.json(
    { countries: COUNTRIES },
    {
      // Static reference data that changes when the committed file is
      // regenerated, which is a deploy. Cached hard so the first dropdown
      // opens instantly on a slow connection, and so an app launch on
      // Bangladeshi mobile data does not pay for it twice.
      headers: { "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800" },
    },
  );
}
