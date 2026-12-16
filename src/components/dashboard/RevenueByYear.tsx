import type { YearSummary } from "@/lib/dashboard/pace";
import { carryOverFor, type CarryOver } from "@/lib/dashboard/carryover";
import { yoyDeltaPct } from "@/lib/dashboard/aggregate";
import { fmtUsd } from "@/lib/dashboard/format";
import { kpiCardClass } from "./kpiCard";

/** One line per year: what was collected, what is still scheduled, and what is late. */
export function RevenueByYear({
  years,
  currentYear,
  carryOver,
  referralTotal,
}: {
  years: YearSummary[];
  currentYear: number;
  carryOver: CarryOver;
  referralTotal: number;
}) {
  const moved = carryOverFor(carryOver, currentYear)?.pushed ?? { amount: 0, count: 0 };
  const scale = Math.max(1, ...years.map((y) => y.collected + y.dueAhead + y.pastDue));

  return (
    <div className={kpiCardClass(false)}>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <div className="font-mono text-[10.5px] uppercase tracking-wide text-ink/50">Revenue by Year</div>
        <div className="flex gap-3 font-mono text-[9.5px] uppercase text-ink/50">
          <span className="flex items-center gap-1">
            <i className="inline-block h-2 w-2 bg-brand-accent" /> Collected
          </span>
          <span className="flex items-center gap-1">
            <i className="inline-block h-2 w-2 bg-brand-accent/35" /> Due ahead
          </span>
          <span className="flex items-center gap-1">
            <i className="inline-block h-2 w-2 border border-dashed border-warning" /> Past due
          </span>
        </div>
      </div>

      <div className="space-y-2.5">
        {years.map((y, i) => {
          const total = y.collected + y.dueAhead;
          const prior = i > 0 ? years[i - 1].collected + years[i - 1].dueAhead : 0;
          const isCurrent = y.year === currentYear;
          const isFuture = y.year > currentYear;
          const delta = !isFuture && i > 0 ? yoyDeltaPct(total, prior) : null;
          const pct = (n: number) => `${(n / scale) * 100}%`;

          return (
            <div key={y.year}>
              <div className="grid grid-cols-[2.75rem_1fr_auto] items-center gap-3">
                <span className={`font-mono text-xs ${isCurrent ? "text-ink" : "text-ink/60"}`}>{y.year}</span>
                <div className="flex h-3.5 w-full items-center bg-canvas">
                  <div className="h-full bg-brand-accent" style={{ width: pct(y.collected) }} />
                  <div className="h-full bg-brand-accent/35" style={{ width: pct(y.dueAhead) }} />
                  {y.pastDue > 0 && <div className="h-full border border-dashed border-warning" style={{ width: pct(y.pastDue) }} />}
                </div>
                <div className="flex items-baseline justify-end gap-2 whitespace-nowrap">
                  <span className={`font-mono text-sm tabular-nums ${isCurrent ? "text-ink" : "text-ink/80"}`}>{fmtUsd(total)}</span>
                  <span
                    className={`w-14 text-right font-mono text-[10.5px] ${
                      delta === null ? "text-ink/40" : delta >= 0 ? "text-positive" : "text-warning"
                    }`}
                  >
                    {delta !== null ? `${delta >= 0 ? "▲" : "▼"} ${Math.abs(delta).toFixed(0)}%` : isFuture ? "scheduled" : ""}
                  </span>
                </div>
              </div>

              {(y.pastDue > 0 || (isCurrent && moved.count > 0) || (y.year === currentYear + 1 && moved.count > 0)) && (
                <div className="ml-[3.5rem] mt-0.5 space-y-0.5 font-mono text-[10.5px]">
                  {isCurrent && y.dueAhead > 0 && (
                    <div className="text-ink/60">
                      {fmtUsd(y.collected)} collected · {fmtUsd(y.dueAhead)} due by Dec 31
                    </div>
                  )}
                  {y.pastDue > 0 && (
                    <div className="text-warning">
                      {fmtUsd(y.pastDue)} past due, not collected{isCurrent ? ` — ${fmtUsd(total + y.pastDue)} if all comes in` : ""}
                    </div>
                  )}
                  {isCurrent && moved.count > 0 && <div className="text-warning">{fmtUsd(moved.amount)} moved into {currentYear + 1}</div>}
                  {y.year === currentYear + 1 && moved.count > 0 && (
                    <div className="text-ink/60">includes {fmtUsd(Math.min(moved.amount, total))} moved from {currentYear}</div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="mt-3 flex items-baseline justify-between border-t border-line pt-2 font-mono text-[10.5px] text-ink/60">
        <span className="uppercase tracking-wide">Referral-sourced (lifetime)</span>
        <span className="tabular-nums text-ink/80">{fmtUsd(referralTotal)}</span>
      </div>
    </div>
  );
}
