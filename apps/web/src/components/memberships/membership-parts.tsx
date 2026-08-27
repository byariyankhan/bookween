import type { ReactNode } from "react";

// The pieces 08.01, 08.05 and 08.06 all draw. One definition each, because
// the reader's list and the writer's list are the same row with different
// words in it, and the status pill appears on both.

// The frames' stat tile (631:9, 608:10): a bordered card with a tiny
// uppercase label over one big number.
export function MembershipStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5 rounded-card border border-border bg-card px-2.5 pb-3 pt-3">
      <span className="truncate text-[9px] font-semibold uppercase leading-none tracking-wide text-text-muted">
        {label}
      </span>
      <span className="truncate text-[19px] font-extrabold leading-tight text-text">{value}</span>
    </div>
  );
}

// Active is the frames' green (#31c850 on #0b2117); canceled is their red
// (#ff6b6b on #261313). Both read as states, not as actions — the one place
// this file uses a destructive TREATMENT is the cancel button on 08.11.
export function MembershipStatusPill({ status }: { status: "active" | "canceled" }) {
  return (
    <span
      className={`shrink-0 rounded-pill px-3 py-1 text-[10px] font-semibold ${
        status === "active" ? "bg-online/12 text-online" : "bg-error/12 text-error"
      }`}
    >
      {status === "active" ? "Active" : "Canceled"}
    </span>
  );
}

// The section headings between cards (631:18, 629:17).
export function MembershipSectionLabel({ children }: { children: ReactNode }) {
  return (
    <h2 className="text-[11px] font-bold uppercase tracking-wide text-text-muted">{children}</h2>
  );
}

// The frames' info note (631:59, 608:57): an "i" in a circle beside a
// heading and one explanatory line.
export function MembershipNote({ title, body }: { title: string; body: string }) {
  return (
    <div className="flex gap-3 rounded-card border border-accent/35 bg-accent/8 p-3.5">
      <span
        aria-hidden="true"
        className="flex size-7 shrink-0 items-center justify-center rounded-full bg-online/12 text-xs font-bold text-online"
      >
        i
      </span>
      <div className="min-w-0">
        <p className="text-xs font-semibold text-text">{title}</p>
        <p className="mt-1.5 text-[10px] leading-[15px] text-text-muted">{body}</p>
      </div>
    </div>
  );
}

// A label/value line inside a details card (629:18, 629:40). `accent` marks
// the value the frame draws in green.
export function MembershipDetailRow({
  icon,
  label,
  value,
  accent = false,
}: {
  icon: string;
  label: string;
  value: ReactNode;
  accent?: boolean;
}) {
  return (
    <div className="flex items-center gap-3 py-3">
      <span
        aria-hidden="true"
        className="flex size-6 shrink-0 items-center justify-center text-[11px] font-bold text-online"
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1 truncate text-xs font-medium text-text">{label}</span>
      <span
        className={`shrink-0 text-[11px] ${accent ? "font-semibold text-online" : "text-text-muted"}`}
      >
        {value}
      </span>
    </div>
  );
}
