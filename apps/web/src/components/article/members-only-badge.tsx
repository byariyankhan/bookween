// The one marker for member-only content, in the three forms the Figma
// membership frames use (633:2 / 633:101 / 633:202 / 633:314).
//
// The label is deliberately not the same in all three. On a feed card it
// says what the article is; on a locked article it says why the page stops;
// on an unlocked one it says the membership is doing its job, which is the
// only place "Active" is honest.
type Variant = "feed" | "locked" | "member";

const LABEL: Record<Variant, string> = {
  feed: "Member-only",
  locked: "Members-only article",
  member: "Member-only · Active",
};

export function MembersOnlyBadge({ variant = "feed" }: { variant?: Variant }) {
  // Over a cover photo the chip needs its own ground to stay readable
  // against whatever the image is; in a feed card it sits on the thumbnail's
  // own dark tone and a lighter fill would fight the reading-time chip
  // beside it.
  const onCover = variant !== "feed";

  return (
    <span
      className={`inline-flex items-center rounded-[6px] px-2 py-1 text-[10px] font-bold leading-none text-accent-bright ${
        onCover
          ? "border border-accent-bright/40 bg-black/70 backdrop-blur-[2px]"
          : "border border-accent-bright/30 bg-black/70"
      }`}
    >
      {LABEL[variant]}
    </span>
  );
}
