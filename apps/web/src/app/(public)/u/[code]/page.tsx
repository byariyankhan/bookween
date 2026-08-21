import { redirect } from "next/navigation";

// `/u/{code}` was the profile URL prefix before it became `/id/{code}` —
// kept as a redirect so any link already shared under the old prefix still
// resolves, rather than breaking outright.
export default async function LegacyProfileRedirect({
  params,
}: PageProps<"/u/[code]">) {
  const { code } = await params;
  redirect(`/id/${encodeURIComponent(code)}`);
}
