// Sharing an article, in one place — the page draws the same action twice
// (the byline/header pair and the engagement row), exactly as Save is drawn
// twice, and Save already shares one hook for the same reason: two copies
// of this would let one of them quietly stop recording the share.
//
// The ping is fire-and-forget. A share must never wait on us, and a failed
// ping is a lost signal, never a failed share. Guests write nothing — the
// route is session-gated and answers 401, which is fine here.
export async function shareArticle({
  postId,
  url,
  title,
}: {
  postId: string;
  url: string;
  title: string;
}): Promise<"shared" | "copied"> {
  void fetch(`/api/articles/${postId}/share`, { method: "POST" }).catch(() => {});

  const nav = typeof navigator === "undefined" ? null : navigator;
  if (nav?.share) {
    try {
      await nav.share({ title, url });
    } catch {
      // Dismissing the native share sheet is not an error.
    }
    return "shared";
  }

  await nav?.clipboard?.writeText(url);
  return "copied";
}
