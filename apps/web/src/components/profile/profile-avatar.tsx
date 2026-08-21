import { PersonIcon } from "@/components/ui/icons";

export function ProfileAvatar() {
  return (
    <div className="flex size-[100px] shrink-0 items-center justify-center overflow-hidden rounded-full bg-accent/35 text-text">
      <PersonIcon className="mt-5 size-[88px]" aria-hidden="true" />
    </div>
  );
}
