import { InfoCircleIcon } from "@/components/ui/icons";

// Figma 386:116. Built to the frame, but reporting the truth: Bookween has
// no subscription backend at all yet — no plans table, no subscriber records,
// no payment provider — so there is nothing to count. The frame's figures
// (2,847 active, $99/mo plans) are illustrative.
//
// Rather than render those as if they were live, the card keeps the designed
// structure and states plainly that the feature has not launched. When the
// plans/subscribers API lands, this component takes real props and the
// not-live banner and the `disabled` actions come off — the layout does not
// change.
const PLACEHOLDER_PLANS = [
  { name: "1 Month", cadence: "monthly" },
  { name: "3 Months", cadence: "quarterly" },
  { name: "12 Months", cadence: "yearly" },
];

export function SubscriptionOverviewCard() {
  return (
    <section className="flex min-w-0 flex-1 flex-col gap-5 rounded-xl border border-admin-border bg-admin-surface p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[18px] font-semibold leading-6 text-text">Subscription Overview</h2>
        <span className="rounded-md bg-admin-warning/15 px-2 py-1 text-[11px] font-bold uppercase tracking-wide text-admin-warning">
          Not live yet
        </span>
      </div>

      <p className="flex items-start gap-2 rounded-[10px] border border-admin-border bg-canvas p-3 text-[12px] leading-[18px] text-text-muted">
        <InfoCircleIcon className="mt-px size-4 shrink-0 text-admin-warning" />
        <span>
          Reader subscriptions haven&apos;t launched — there are no plans or subscribers to report on yet.
          This screen is ready for the numbers as soon as the billing side exists.
        </span>
      </p>

      <div className="flex flex-wrap gap-3">
        <MiniStat label="Active Subscribers" tone="text-accent" />
        <MiniStat label="Expired" tone="text-admin-danger" />
        <MiniStat label="Trial" tone="text-admin-warning" />
      </div>

      <div className="flex flex-col gap-3">
        <h3 className="text-[13px] font-semibold leading-[18px] text-text">Subscription Plans</h3>
        <ul className="flex flex-col overflow-hidden rounded-[10px] border border-admin-border bg-canvas">
          {PLACEHOLDER_PLANS.map((plan, index) => (
            <li
              key={plan.name}
              className={`flex items-center justify-between gap-3 p-3 ${
                index > 0 ? "border-t border-admin-border" : ""
              }`}
            >
              <span className="flex min-w-0 flex-wrap items-baseline gap-3">
                <span className="text-[14px] font-semibold leading-5 text-text">{plan.name}</span>
                <span className="text-[14px] leading-5 text-text-muted">Price not set</span>
                <span className="text-[14px] leading-5 text-text-muted">No subscribers</span>
              </span>
              <span className="shrink-0 text-[13px] font-semibold leading-[18px] text-text-faint">Edit</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          disabled
          title="Available once subscriptions launch"
          className="flex h-10 items-center justify-center rounded-[10px] border border-accent bg-canvas px-4 text-[13px] font-semibold leading-[18px] text-accent disabled:cursor-not-allowed disabled:opacity-50"
        >
          Create New Plan
        </button>
        <button
          type="button"
          disabled
          title="Available once subscriptions launch"
          className="flex h-10 items-center justify-center rounded-[10px] border border-admin-border bg-canvas px-4 text-[13px] font-semibold leading-[18px] text-text disabled:cursor-not-allowed disabled:opacity-50"
        >
          Export Data
        </button>
      </div>
    </section>
  );
}

function MiniStat({ label, tone }: { label: string; tone: string }) {
  return (
    <div className="flex min-w-[120px] flex-1 flex-col gap-1 rounded-[10px] border border-admin-border bg-canvas p-3">
      <span className="text-[12px] leading-4 text-text-muted">{label}</span>
      <span className={`text-[18px] font-bold leading-6 ${tone}`}>&mdash;</span>
    </div>
  );
}
