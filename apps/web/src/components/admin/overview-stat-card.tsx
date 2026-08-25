import { ArrowDownIcon, ArrowUpIcon } from "@/components/ui/icons";
import type { OverviewStat } from "@/server/admin-overview";

// One headline metric (Figma 386:63). The trend line is a real 30-day vs
// previous-30-day comparison — see admin-overview.ts. A period with no prior
// activity renders as "new", never as an infinite percentage, and a pair of
// empty periods renders as a dash rather than a made-up 0%.
export function OverviewStatCard({
  label,
  value,
  icon,
}: {
  label: string;
  value: OverviewStat;
  icon: React.ReactNode;
}) {
  return (
    <section className="flex min-w-0 flex-1 flex-col gap-4 rounded-xl border border-admin-border bg-admin-surface p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-[13px] leading-[18px] text-text-muted">{label}</h2>
        <span className="flex items-center rounded-lg bg-accent/12 p-2 text-accent">{icon}</span>
      </div>
      <div className="flex flex-col gap-1">
        <p className="text-[28px] font-bold leading-9 text-text">{value.total.toLocaleString("en-US")}</p>
        <TrendLine trend={value.trend} />
      </div>
    </section>
  );
}

function TrendLine({ trend }: { trend: OverviewStat["trend"] }) {
  if (trend.kind === "flat") {
    return <p className="text-[12px] font-medium leading-4 text-text-muted">No change vs last month</p>;
  }

  if (trend.kind === "new") {
    return (
      <p className="flex items-center gap-1 text-[12px] leading-4">
        <ArrowUpIcon className="size-3 text-admin-positive" />
        <span className="font-semibold text-admin-positive">
          +{trend.count.toLocaleString("en-US")}
        </span>
        <span className="font-medium text-text-muted">first activity this month</span>
      </p>
    );
  }

  if (trend.percent === 0) {
    return <p className="text-[12px] font-medium leading-4 text-text-muted">Flat vs last month</p>;
  }

  const isUp = trend.percent > 0;
  return (
    <p className="flex items-center gap-1 text-[12px] leading-4">
      {isUp ? (
        <ArrowUpIcon className="size-3 text-admin-positive" />
      ) : (
        <ArrowDownIcon className="size-3 text-admin-danger" />
      )}
      <span className={`font-semibold ${isUp ? "text-admin-positive" : "text-admin-danger"}`}>
        {isUp ? "+" : ""}
        {trend.percent}%
      </span>
      <span className="font-medium text-text-muted">vs last month</span>
    </p>
  );
}
