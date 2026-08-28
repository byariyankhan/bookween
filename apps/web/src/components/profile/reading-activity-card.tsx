import { ClockIcon, OpenBookIcon } from "@/components/ui/icons";

export type ReadingActivityStats = {
  thisMonth: { articlesRead: number; avgMinutes: number };
  lifetime: { articlesRead: number; avgMinutes: number };
  readingDaysThisMonth: number;
};

// Figma 04.03/04.05 "Reading Activity / Unified Card" (711:61).
//
// One card holding both periods side by side, not two stacked groups: the
// point of the design is comparing this month against lifetime at a glance,
// and that only reads if they share a row and a divider.
//
// Public on every profile, not only your own — the founder's reason is that
// letting friends see and compare what they read is why it is shown at all.
//
// Desktop is 921:2/921:4 — the same card at the full 1100px measure, with the
// two periods on a true half-and-half split (the frame puts its divider at
// x=550 of 1100) instead of the phone's tighter side-by-side. Same tree, wider
// numbers: the cap that used to hold it to 560px is gone, because at desktop
// this card IS the column.
export function ReadingActivityCard({ stats }: { stats: ReadingActivityStats }) {
  return (
    <section>
      <h2 className="text-xs font-semibold uppercase tracking-[0.45px] text-text-muted md:text-[13px]">
        Reading Activity
      </h2>
      <div className="mt-3 rounded-[18px] border border-border bg-card p-4 md:mt-4 md:rounded-[20px] md:p-[18px]">
        <div className="flex items-stretch gap-4 md:gap-0">
          <PeriodColumn
            label="This month"
            highlighted
            articlesRead={stats.thisMonth.articlesRead}
            avgMinutes={stats.thisMonth.avgMinutes}
          />
          <span className="w-px shrink-0 self-stretch bg-border md:mr-[18px]" aria-hidden="true" />
          <PeriodColumn
            label="Lifetime"
            highlighted={false}
            articlesRead={stats.lifetime.articlesRead}
            avgMinutes={stats.lifetime.avgMinutes}
          />
        </div>
        <span className="mt-4 block h-px w-full bg-border md:mt-5" aria-hidden="true" />
        <p className="mt-3 flex items-center gap-2 text-[11px] font-medium text-text-muted md:mt-4 md:text-[13px]">
          <span className="size-1.5 shrink-0 rounded-full bg-accent-soft md:size-[7px]" aria-hidden="true" />
          {stats.readingDaysThisMonth} reading day
          {stats.readingDaysThisMonth === 1 ? "" : "s"} this month
        </p>
      </div>
    </section>
  );
}

function PeriodColumn({
  label,
  highlighted,
  articlesRead,
  avgMinutes,
}: {
  label: string;
  highlighted: boolean;
  articlesRead: number;
  avgMinutes: number;
}) {
  return (
    <div className="min-w-0 flex-1 md:basis-1/2">
      <p
        className={`inline-flex rounded-pill px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.3px] md:px-[9px] md:py-[6px] md:text-[11px] ${
          highlighted ? "bg-accent/20 text-accent-soft" : "bg-surface text-text-muted"
        }`}
      >
        {label}
      </p>
      <Metric
        icon={<OpenBookIcon className="size-[18px] text-accent-soft md:size-5" aria-hidden="true" />}
        value={String(articlesRead)}
        label="articles read"
      />
      <Metric
        icon={<ClockIcon className="size-[18px] text-accent-soft md:size-5" aria-hidden="true" />}
        // An account that has read nothing has no average to state, and a
        // fabricated "0.0 min" would read as a measurement.
        value={avgMinutes > 0 ? `${avgMinutes.toFixed(1)} min` : "—"}
        label="avg reading time"
      />
    </div>
  );
}

function Metric({
  icon,
  value,
  label,
}: {
  icon: React.ReactNode;
  value: string;
  label: string;
}) {
  return (
    <div className="mt-3 flex min-w-0 items-center gap-2.5 md:mt-4 md:gap-[14px]">
      <span
        className="flex size-[30px] shrink-0 items-center justify-center rounded-[15px] bg-accent/20 md:size-[34px] md:rounded-[17px]"
        aria-hidden="true"
      >
        {icon}
      </span>
      <span className="min-w-0">
        <span className="block truncate text-xl font-semibold leading-tight text-text md:text-3xl">
          {value}
        </span>
        <span className="block truncate text-[11px] text-text-muted md:text-[13px]">{label}</span>
      </span>
    </div>
  );
}
