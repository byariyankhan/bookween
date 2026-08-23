import { BookIcon } from "@/components/ui/icons";

export function MobileAuthArtwork() {
  return (
    <>
      <BookIcon
        aria-hidden="true"
        className="pointer-events-none fixed -left-10 top-16 z-0 h-32 w-52 text-accent/[0.07] lg:hidden"
        strokeWidth={1.25}
      />
      <BookIcon
        aria-hidden="true"
        className="pointer-events-none fixed -bottom-2 -right-10 z-0 h-40 w-52 text-accent/[0.06] lg:hidden"
        strokeWidth={1.25}
      />
    </>
  );
}
