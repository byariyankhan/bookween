import { InfoCircleIcon } from "@/components/ui/icons";

// Figma 386:152. The donut is drawn from values rather than pasted in as the
// frame's three exported arc SVGs on purpose: those arcs hard-code 68/22/10,
// so shipping them would bake a fixed picture in place of a chart. This one
// renders whatever it is given, and renders an honestly empty ring when there
// is nothing to show — which is the case today, since paid memberships have
// no subscriber backend yet.
//
// Series colors are the design's own (accent / muted / amber). Checked with
// the palette validator against this card's surface: worst adjacent pair
// separates by dE 13.3 for protanopia and 15.3 for tritanopia, both clear of
// the 8 threshold. Accent-on-surface contrast sits under 3:1, so the legend
// always carries the label and the real value — identity is never color alone.
export type MembershipSegment = { label: string; value: number; color: string };

const RADIUS = 69;
const STROKE = 22;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
// A 2px hairline of surface between neighbouring segments, so adjacent fills
// read as separate arcs instead of one continuous band.
const GAP = 2;

export function MembershipOverviewCard({
  segments,
  launched,
}: {
  segments: MembershipSegment[];
  launched: boolean;
}) {
  const total = segments.reduce((sum, segment) => sum + segment.value, 0);
  const hasData = launched && total > 0;
  const activeRatio = hasData ? Math.round((segments[0].value / total) * 100) : null;

  let offset = 0;

  return (
    <section className="flex w-full shrink-0 flex-col gap-5 rounded-xl border border-admin-border bg-admin-surface p-6 lg:w-[400px]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[18px] font-semibold leading-6 text-text">Membership Overview</h2>
        {!launched && (
          <span className="rounded-md bg-admin-warning/15 px-2 py-1 text-[11px] font-bold uppercase tracking-wide text-admin-warning">
            Not live yet
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-6 py-2">
        <div className="relative size-40 shrink-0">
          <svg viewBox="0 0 160 160" className="size-40 -rotate-90" role="img" aria-label="Membership status breakdown">
            <circle
              cx="80"
              cy="80"
              r={RADIUS}
              fill="none"
              strokeWidth={STROKE}
              className="stroke-canvas"
            />
            {hasData &&
              segments.map((segment) => {
                const length = (segment.value / total) * CIRCUMFERENCE;
                // Never let the gap eat a sliver segment entirely.
                const drawn = Math.max(length - GAP, 0.5);
                const dash = `${drawn} ${CIRCUMFERENCE - drawn}`;
                const thisOffset = offset;
                offset += length;
                return (
                  <circle
                    key={segment.label}
                    cx="80"
                    cy="80"
                    r={RADIUS}
                    fill="none"
                    strokeWidth={STROKE}
                    stroke={segment.color}
                    strokeDasharray={dash}
                    strokeDashoffset={-thisOffset}
                  />
                );
              })}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-0.5">
            <span className="text-[20px] font-bold text-text">{activeRatio === null ? "—" : `${activeRatio}%`}</span>
            <span className="text-[12px] font-medium leading-4 text-text-muted">Active Ratio</span>
          </div>
        </div>

        <ul className="flex flex-col gap-3">
          {segments.map((segment) => (
            <li key={segment.label} className="flex items-center gap-2">
              <span
                aria-hidden
                className="size-3 shrink-0 rounded-[3px]"
                style={{ backgroundColor: segment.color }}
              />
              <span className="text-[13px] leading-[18px] text-text">
                {segment.label}
                <span className="text-text-muted">
                  {" "}
                  ({hasData ? segment.value.toLocaleString("en-US") : "—"})
                </span>
              </span>
            </li>
          ))}
        </ul>
      </div>

      {!launched && (
        <p className="flex items-start gap-2 rounded-[10px] border border-admin-border bg-canvas p-3 text-[12px] leading-[18px] text-text-muted">
          <InfoCircleIcon className="mt-px size-4 shrink-0 text-admin-warning" />
          <span>
            Writers can set a membership price, but readers can&apos;t buy one yet — so there are no
            active, expired, or trial members to chart.
          </span>
        </p>
      )}
    </section>
  );
}
