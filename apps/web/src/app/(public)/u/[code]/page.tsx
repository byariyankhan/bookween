import { notFound, redirect } from "next/navigation";
import { db } from "@/server/db/client";

// `/u/{code}` was the profile URL prefix before it became `/id/{code}` —
// kept as a redirect so any link already shared under the old prefix still
// resolves. The incoming code might be the profile's *current* code (for
// anything not yet regenerated) or its preserved `legacyCode` (for a
// profile whose code was later regenerated to the name-based scheme — see
// 0015_profile_legacy_code.ts) — either way, redirect to whatever `code`
// actually is *now*, not the literal segment that arrived here.
export default async function LegacyProfileRedirect({
  params,
}: PageProps<"/u/[code]">) {
  const { code: incoming } = await params;

  const profile = await db
    .selectFrom("profile")
    .select("code")
    .where((eb) => eb.or([eb("code", "=", incoming), eb("legacyCode", "=", incoming)]))
    .executeTakeFirst();

  if (!profile) {
    notFound();
  }

  redirect(`/id/${encodeURIComponent(profile.code)}`);
}
