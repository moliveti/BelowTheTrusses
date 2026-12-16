import type { PaceRow } from "@/lib/dashboard/pace";
import { fmtUsd } from "@/lib/dashboard/format";
import { kpiCardClass } from "./kpiCard";

const KIND_LABEL = { year: "Year", quarter: "Quarter", month: "Month" } as const;

/** Cash collected so far this year, quarter and month against the same point last year. */
export function PaceCard({ pace }: { pace: PaceRow[] }) {
  return (
    <div className={kpiCardClass(false)}>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <div className="font-mono text-[10.5px] uppercase tracking-wide text-ink/50">Pace vs Last Year</div>
        <div className="font-mono text-[9.5px] uppercase text-ink/50">Collected, same dates last year</div>
      </div>

      <div className="divide-y divide-line">
        {pace.map((p) => {
          const ahead = p.delta >= 0;
          return (
            <div key={p.kind} className="py-2 first:pt-0 last:pb-0">
              <div className="grid grid-cols-[4.5rem_1fr_auto] items-center gap-3">
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-wide text-ink/50">{KIND_LABEL[p.kind]}</div>
                  <div className="font-mono text-xs text-ink">{p.label}</div>
                </div>
                <div>
                  <div className="font-mono text-lg tabular-nums text-ink">{fmtUsd(p.collected)}</div>
                  <div className="whitespace-nowrap font-mono text-[10.5px] text-ink/50">{p.range}</div>
                </div>
                <div className="text-right font-mono text-[10.5px]">
                  {p.deltaPct !== null ? (
                    <div className={`text-sm ${ahead ? "text-positive" : "text-warning"}`}>
                      {ahead ? "▲" : "▼"} {Math.abs(p.deltaPct).toFixed(0)}%
                    </div>
                  ) : (
                    <div className="text-sm text-ink/40">—</div>
                  )}
                  <div className="whitespace-nowrap text-ink/60">
                    {ahead ? "+" : "−"}
                    {fmtUsd(Math.abs(p.delta))} vs {fmtUsd(p.priorToDate)}
                  </div>
                </div>
              </div>
              <div className="ml-[5.25rem] mt-0.5 font-mono text-[10.5px] text-ink/40">
                last year&apos;s full {p.kind} {fmtUsd(p.priorFull)}
                {p.dueAhead > 0 ? ` · ${fmtUsd(p.dueAhead)} due ahead` : ""}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
