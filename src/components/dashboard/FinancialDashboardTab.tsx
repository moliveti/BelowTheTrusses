"use client";

import { useMemo, useState } from "react";
import type { RevenueMode, RevenueRow } from "@/lib/dashboard/types";
import type { PendingQuotes } from "@/lib/quotes/pipeline";
import type { CarryOver } from "@/lib/dashboard/carryover";
import { computePace, summarizeYears } from "@/lib/dashboard/pace";
import { ModeToggle } from "./ModeToggle";
import { RevenueByYear } from "./RevenueByYear";
import { PaceCard } from "./PaceCard";
import { CarryOverSection } from "./CarryOverSection";
import { YoyChart } from "./YoyChart";
import { BreakdownTable } from "./BreakdownTable";
import { BusinessMix, type MixPeriod } from "./BusinessMix";

export function FinancialDashboardTab({
  rows,
  collectedRows,
  forecastRows,
  mode,
  onModeChange,
  today,
  currentYear,
  currentMonth,
  carryOver,
  pendingQuotes,
}: {
  rows: RevenueRow[];
  collectedRows: RevenueRow[];
  forecastRows: RevenueRow[];
  mode: RevenueMode;
  onModeChange: (mode: RevenueMode) => void;
  /** Today as YYYY-MM-DD, the one date every pace and "past due" figure is measured from. */
  today: string;
  currentYear: number;
  currentMonth: number;
  carryOver: CarryOver;
  /** Owners only (Amy + Mariano): quote amounts are never shown to anyone else, who keep the Business Mix widget. */
  pendingQuotes: PendingQuotes | null;
}) {
  const [mixPeriod, setMixPeriod] = useState<MixPeriod>("ytd");

  const years = useMemo(() => summarizeYears(collectedRows, forecastRows, today), [collectedRows, forecastRows, today]);
  const pace = useMemo(() => computePace(collectedRows, forecastRows, today), [collectedRows, forecastRows, today]);
  const referralTotal = useMemo(() => rows.filter((r) => r.referralSourceId).reduce((s, r) => s + r.amount, 0), [rows]);

  function handleYearClick(year: number) {
    setMixPeriod(year === currentYear ? "ytd" : year);
  }

  return (
    <div>
      <div className="mb-4 flex items-baseline justify-between border-b-[1.5px] border-ink pb-2">
        <h2 className="text-lg font-normal">Dashboard</h2>
        <span className="font-mono text-[10.5px] uppercase tracking-wide text-ink/50">How Are We Doing?</span>
      </div>

      <div className="mb-4 flex items-center justify-end">
        <ModeToggle mode={mode} onChange={onModeChange} />
      </div>

      <section className="mb-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <RevenueByYear years={years} currentYear={currentYear} carryOver={carryOver} referralTotal={referralTotal} />
        <PaceCard pace={pace} />
      </section>

      <section className={`mb-12 grid grid-cols-1 items-start gap-4 ${pendingQuotes ? "" : "lg:grid-cols-[2fr_1fr]"}`}>
        <CarryOverSection carryOver={carryOver} currentYear={currentYear} pendingQuotes={pendingQuotes} />
        {!pendingQuotes && (
          <BusinessMix
            rows={rows}
            currentYear={currentYear}
            currentMonth={currentMonth}
            period={mixPeriod}
            onPeriodChange={setMixPeriod}
          />
        )}
      </section>

      <section className="mb-12">
        <div className="mb-4 flex items-baseline justify-between border-b-[1.5px] border-ink pb-2">
          <h2 className="text-lg font-normal">Year-over-Year Revenue</h2>
          <span className="font-mono text-[10.5px] uppercase tracking-wide text-ink/50">
            {mode === "revenue" ? "Cash Collected" : "Revenue + Forecast"}
          </span>
        </div>
        <YoyChart
          collectedRows={collectedRows}
          forecastRows={forecastRows}
          showForecast={mode === "revenue_forecast"}
          currentYear={currentYear}
        />
      </section>

      <section className="mb-12">
        <div className="mb-4 flex items-baseline justify-between border-b-[1.5px] border-ink pb-2">
          <h2 className="text-lg font-normal">Monthly Breakdown</h2>
        </div>
        <BreakdownTable rows={rows} onYearClick={handleYearClick} />
      </section>
    </div>
  );
}
