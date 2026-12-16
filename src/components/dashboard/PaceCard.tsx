import type { PaceRow } from "@/lib/dashboard/pace";
import { fmtUsd } from "@/lib/dashboard/format";
import { kpiCardClass } from "./kpiCard";

const KIND_LABEL = { year: "Year", quarter: "Quarter", month: "Month" } as const;

/** 99.7% down must not read as "100%", which would mean nothing came in at all. */
function fmtPct(pct: number): string {
  const abs = Math.abs(pct);
  return `${pct < 0 && abs >= 99.5 && abs < 100 ? abs.toFixed(1) : abs.toFixed(0)}%`;
}

/** Cash collected so far this year, quarter and month against the same point last year. */
export function PaceCard({ pace }: { pace: PaceRow[] }) {
  return (
    <div className={kpiCardClass(false)}>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <div className="font-mono text-[10.5px] uppercase tracking-wide text-ink/50">Pace vs Last Year</div>
        <div className="font-mono text-[9.5px] uppercase text-ink/50">Collected through {pace[0]?.through}</div>
      </div>

      <div className="divide-y divide-line">
        {pace.map((p) => {
          const ahead = p.delta >= 0;
          const tone = ahead ? "text-positive" : "text-warning";
          return (
            <div key={p.kind} title={p.range} className="grid grid-cols-[4.5rem_1fr_auto] items-center gap-3 py-2.5 first:pt-0 last:pb-0">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-wide text-ink/50">{KIND_LABEL[p.kind]}</div>
                <div className="font-mono text-xs text-ink">{p.label}</div>
              </div>
              <div>
                <div className="font-mono text-lg tabular-nums text-ink">{fmtUsd(p.collected)}</div>
                <div className="font-mono text-[10.5px] text-ink/60">
                  {p.priorLabel}: {fmtUsd(p.priorToDate)}
                </div>
              </div>
              <div className={`text-right font-mono tabular-nums ${tone}`}>
                <div className="text-sm">
                  {ahead ? "+" : "−"}
                  {fmtUsd(Math.abs(p.delta))}
                </div>
                <div className="text-[11px]">
                  {p.deltaPct !== null ? `${ahead ? "▲" : "▼"} ${fmtPct(p.deltaPct)}` : <span className="text-ink/40">—</span>}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
