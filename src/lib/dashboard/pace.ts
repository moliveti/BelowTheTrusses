import type { RevenueRow } from "./types";
import { yoyDeltaPct } from "./aggregate";
import { MONTH_LABELS } from "./format";

/** A calendar date as a sortable number, e.g. 2026-12-16 -> 20261216. */
export const dateKey = (year: number, month: number, day: number): number => year * 10000 + month * 100 + day;

export const rowKey = (r: RevenueRow): number => dateKey(r.year, r.month, r.day);

const isoKey = (iso: string): number => Number(iso.replace(/-/g, ""));

const daysIn = (year: number, month: number): number => new Date(Date.UTC(year, month, 0)).getUTCDate();

const sumBetween = (rows: RevenueRow[], from: number, to: number): number =>
  rows.reduce((s, r) => {
    const k = rowKey(r);
    return k >= from && k <= to ? s + r.amount : s;
  }, 0);

/** Scheduled payments due today or later: the only part of the forecast that is still ahead of us. */
export function upcomingRows(rows: RevenueRow[], today: string): RevenueRow[] {
  const t = isoKey(today);
  return rows.filter((r) => rowKey(r) >= t);
}

export type PaceKind = "year" | "quarter" | "month";

export interface PaceRow {
  kind: PaceKind;
  /** "2026", "Q4 2026", "Dec 2026" */
  label: string;
  /** "Jan 1 – Dec 16" */
  range: string;
  /** Cash collected from the start of the period through today. */
  collected: number;
  /** Collected over the same dates one year earlier. */
  priorToDate: number;
  /** Everything collected in the whole of the same period last year. */
  priorFull: number;
  delta: number;
  /** Null when there was nothing collected at this point last year to compare with. */
  deltaPct: number | null;
  /** Scheduled for the rest of this period (due today or later). */
  dueAhead: number;
}

function rangeLabel(startMonth: number, startDay: number, month: number, day: number): string {
  return startMonth === month
    ? `${MONTH_LABELS[month - 1]} ${startDay} – ${day}`
    : `${MONTH_LABELS[startMonth - 1]} ${startDay} – ${MONTH_LABELS[month - 1]} ${day}`;
}

/** How this year, this quarter and this month are going against the same point last year. */
export function computePace(collected: RevenueRow[], forecast: RevenueRow[], today: string): PaceRow[] {
  const [year, month, day] = today.split("-").map(Number);
  const quarterStart = Math.floor((month - 1) / 3) * 3 + 1;
  const quarter = Math.floor((month - 1) / 3) + 1;

  const periods: { kind: PaceKind; label: string; startMonth: number; endMonth: number }[] = [
    { kind: "year", label: String(year), startMonth: 1, endMonth: 12 },
    { kind: "quarter", label: `Q${quarter} ${year}`, startMonth: quarterStart, endMonth: quarterStart + 2 },
    { kind: "month", label: `${MONTH_LABELS[month - 1]} ${year}`, startMonth: month, endMonth: month },
  ];

  return periods.map(({ kind, label, startMonth, endMonth }) => {
    const start = dateKey(year, startMonth, 1);
    const end = dateKey(year, endMonth, daysIn(year, endMonth));
    const todayKey = dateKey(year, month, day);

    // Same calendar dates a year earlier; Feb 29 falls back to Feb 28.
    const priorYear = year - 1;
    const priorStart = dateKey(priorYear, startMonth, 1);
    const priorToday = dateKey(priorYear, month, Math.min(day, daysIn(priorYear, month)));
    const priorEnd = dateKey(priorYear, endMonth, daysIn(priorYear, endMonth));

    const now = sumBetween(collected, start, todayKey);
    const before = sumBetween(collected, priorStart, priorToday);
    return {
      kind,
      label,
      range: rangeLabel(startMonth, 1, month, day),
      collected: now,
      priorToDate: before,
      priorFull: sumBetween(collected, priorStart, priorEnd),
      delta: now - before,
      deltaPct: yoyDeltaPct(now, before),
      dueAhead: sumBetween(forecast, todayKey, end),
    };
  });
}

export interface YearSummary {
  year: number;
  collected: number;
  /** Scheduled, due today or later. */
  dueAhead: number;
  /** Unpaid and already past its due date. */
  pastDue: number;
}

/** Every year in the data, oldest first: what was collected, what is still scheduled, and what is late. */
export function summarizeYears(collected: RevenueRow[], forecast: RevenueRow[], today: string): YearSummary[] {
  const t = isoKey(today);
  const byYear = new Map<number, YearSummary>();
  const entry = (year: number): YearSummary => {
    let e = byYear.get(year);
    if (!e) {
      e = { year, collected: 0, dueAhead: 0, pastDue: 0 };
      byYear.set(year, e);
    }
    return e;
  };

  for (const r of collected) entry(r.year).collected += r.amount;
  for (const r of forecast) {
    if (rowKey(r) >= t) entry(r.year).dueAhead += r.amount;
    else entry(r.year).pastDue += r.amount;
  }
  return Array.from(byYear.values()).sort((a, b) => a.year - b.year);
}
