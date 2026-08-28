"use client";

// The one switch.
//
// There were three, hand-built in three files, and all three had the same
// bug: the knob was positioned `absolute` with no `left`, so it started
// from its static position rather than from the track's edge and the
// translate carried it OUT of the track — measured 18px past the right
// edge on the notification settings screen (the founder's screenshot).
//
// The geometry here is stated once and is deliberately arithmetic rather
// than eyeballed: a 44x24 track, a 20px knob inset 2px, so the travel is
// 44 - 20 - (2 x 2) = 20px. Change the track and the travel has to change
// with it, which is exactly the sum three separate copies got wrong.
export function Switch({
  checked,
  onChange,
  label,
  disabled = false,
}: {
  checked: boolean;
  onChange: () => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={onChange}
      className={`tap-target relative h-6 w-11 shrink-0 rounded-pill transition-colors focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas disabled:cursor-not-allowed disabled:opacity-50 ${
        checked ? "bg-accent" : "bg-surface-hover"
      }`}
    >
      <span
        aria-hidden="true"
        className={`absolute left-0.5 top-0.5 size-5 rounded-full bg-text shadow-[0_1px_2px_rgb(0_0_0/0.4)] transition-transform duration-200 ${
          checked ? "translate-x-5" : "translate-x-0"
        }`}
      />
    </button>
  );
}
