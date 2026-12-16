import type { DashboardData, ProjectType, ReferralSource, RevenueRow } from "./types";
import { carryOverFor, totalPastDue, type CarryOver, type CarryOverTotal } from "./carryover";
import {
  PROJECT_TYPES,
  monthlyByTypeForYear,
  monthlyTotalsForYear,
  yearTotal,
  yearlyTotalsByType,
  yoyDeltaPct,
} from "./aggregate";

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export interface YoyInsightFacts {
  currentYear: number;
  priorYear: number;
  currentYearTotal: number;
  priorYearTotal: number;
  yoyDeltaPct: number | null;
  categoryTrends: { type: ProjectType; currentTotal: number; priorTotal: number; deltaPct: number | null }[];
  biggestSwing: {
    month: string;
    currentAmount: number;
    priorAmount: number;
    deltaAbs: number;
    topReferral: { name: string; amount: number } | null;
  } | null;
  biggestForecastMonth: { month: string; amount: number; topCategory: ProjectType | null } | null;
  totalOutstanding: number;
  currentYearForecastByMonth: { month: string; amount: number }[];
  nextYear: number;
  /** Payments already scheduled for next year. */
  nextYearScheduledTotal: number;
  /** Revenue sliding between years; null when the history isn't available. */
  carryOver: {
    /** Rescheduled out of the current year into a later one. */
    movedIntoNextYear: CarryOverTotal;
    /** Unpaid and already late, still counted in the year it was due. */
    pastDueUnpaid: CarryOverTotal;
    /** Rescheduled or collected late from the prior year into the current one. */
    carriedIntoCurrentYearFromPrior: CarryOverTotal;
  } | null;
}

function monthlyReferralAmounts(rows: RevenueRow[], year: number, month: number, referralSources: ReferralSource[]) {
  const nameById = new Map(referralSources.map((r) => [r.id, r.name]));
  const totals = new Map<string, number>();
  for (const r of rows) {
    if (r.year !== year || r.month !== month || !r.referralSourceId) continue;
    const name = nameById.get(r.referralSourceId) ?? "Unknown";
    totals.set(name, (totals.get(name) ?? 0) + r.amount);
  }
  return Array.from(totals.entries())
    .map(([name, amount]) => ({ name, amount }))
    .sort((a, b) => b.amount - a.amount);
}

/** All deterministic, computed straight from the data — nothing here is inferred or guessed. */
export function computeYoyInsightFacts(data: DashboardData, currentYear: number, carryOver?: CarryOver): YoyInsightFacts {
  const priorYear = currentYear - 1;
  const combined = [...data.collected, ...data.forecast];

  const currentYearTotal = yearTotal(combined, currentYear);
  const priorYearTotal = yearTotal(combined, priorYear);

  const categoryTrends = PROJECT_TYPES.map((type) => {
    const currentTotals = yearlyTotalsByType(combined, currentYear);
    const priorTotals = yearlyTotalsByType(combined, priorYear);
    return {
      type,
      currentTotal: currentTotals[type],
      priorTotal: priorTotals[type],
      deltaPct: yoyDeltaPct(currentTotals[type], priorTotals[type]),
    };
  });

  const currentMonthly = monthlyTotalsForYear(combined, currentYear);
  const priorMonthly = monthlyTotalsForYear(combined, priorYear);

  let biggestSwing: YoyInsightFacts["biggestSwing"] = null;
  let maxAbsDelta = 0;
  for (let i = 0; i < 12; i++) {
    const delta = currentMonthly[i] - priorMonthly[i];
    if (Math.abs(delta) > maxAbsDelta && (currentMonthly[i] > 0 || priorMonthly[i] > 0)) {
      maxAbsDelta = Math.abs(delta);
      const topReferral = monthlyReferralAmounts(combined, currentYear, i + 1, data.referralSources)[0] ?? null;
      biggestSwing = {
        month: MONTH_NAMES[i],
        currentAmount: currentMonthly[i],
        priorAmount: priorMonthly[i],
        deltaAbs: delta,
        topReferral,
      };
    }
  }

  const forecastMonthly = monthlyTotalsForYear(data.forecast, currentYear);
  const forecastByType = monthlyByTypeForYear(data.forecast, currentYear);
  let biggestForecastMonth: YoyInsightFacts["biggestForecastMonth"] = null;
  let maxForecast = 0;
  for (let i = 0; i < 12; i++) {
    if (forecastMonthly[i] > maxForecast) {
      maxForecast = forecastMonthly[i];
      let topCategory: ProjectType | null = null;
      let topCategoryAmount = 0;
      for (const type of PROJECT_TYPES) {
        if (forecastByType[type][i] > topCategoryAmount) {
          topCategoryAmount = forecastByType[type][i];
          topCategory = type;
        }
      }
      biggestForecastMonth = { month: MONTH_NAMES[i], amount: forecastMonthly[i], topCategory };
    }
  }

  // "How much is still left to be paid" — every outstanding milestone
  // balance regardless of year, not just the current-year slice used above.
  const totalOutstanding = [...data.forecast].reduce((sum, r) => sum + r.amount, 0);

  const currentYearForecastByMonth = forecastMonthly
    .map((amount, i) => ({ month: MONTH_NAMES[i], amount }))
    .filter((m) => m.amount > 0);

  return {
    currentYear,
    priorYear,
    currentYearTotal,
    priorYearTotal,
    yoyDeltaPct: yoyDeltaPct(currentYearTotal, priorYearTotal),
    categoryTrends,
    biggestSwing,
    biggestForecastMonth,
    totalOutstanding,
    currentYearForecastByMonth,
    nextYear: currentYear + 1,
    nextYearScheduledTotal: yearTotal(data.forecast, currentYear + 1),
    carryOver: carryOver ? summarizeCarryOver(carryOver, currentYear) : null,
  };
}

function summarizeCarryOver(carryOver: CarryOver, currentYear: number): NonNullable<YoyInsightFacts["carryOver"]> {
  const none: CarryOverTotal = { amount: 0, count: 0 };
  const now = carryOverFor(carryOver, currentYear);
  const prior = carryOverFor(carryOver, currentYear - 1);
  return {
    movedIntoNextYear: now?.pushed ?? none,
    pastDueUnpaid: totalPastDue(carryOver),
    carriedIntoCurrentYearFromPrior: {
      amount: (prior?.pushed.amount ?? 0) + (prior?.paidLate.amount ?? 0),
      count: (prior?.pushed.count ?? 0) + (prior?.paidLate.count ?? 0),
    },
  };
}
