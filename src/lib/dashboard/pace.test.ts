import { describe, expect, it } from "vitest";
import type { RevenueRow } from "./types";
import { computePace, summarizeYears, upcomingRows } from "./pace";

const row = (year: number, month: number, day: number, amount: number): RevenueRow => ({
  year,
  month,
  day,
  type: "Residential",
  amount,
  referralSourceId: null,
  projectId: "p1",
  projectName: "P",
});

const TODAY = "2026-12-16";

describe("upcomingRows", () => {
  it("keeps only payments due today or later", () => {
    const rows = [row(2026, 12, 15, 1), row(2026, 12, 16, 2), row(2027, 1, 1, 3)];
    expect(upcomingRows(rows, TODAY).map((r) => r.amount)).toEqual([2, 3]);
  });
});

describe("computePace", () => {
  const collected = [
    // this year
    row(2026, 3, 10, 1000),
    row(2026, 11, 20, 500),
    row(2026, 12, 3, 300),
    row(2026, 12, 20, 9999), // after today: not collected yet as far as pace goes
    // last year
    row(2025, 3, 10, 400),
    row(2025, 11, 5, 100),
    row(2025, 12, 10, 200),
    row(2025, 12, 28, 700), // after this point last year, but inside last December
  ];

  it("compares year to date with the same dates last year", () => {
    const [year] = computePace(collected, [], TODAY);
    expect(year.label).toBe("2026");
    expect(year.range).toBe("Jan 1 – Dec 16");
    expect(year.collected).toBe(1800);
    expect(year.priorToDate).toBe(700);
    expect(year.priorFull).toBe(1400);
    expect(year.delta).toBe(1100);
    expect(year.deltaPct).toBeCloseTo(157.14, 1);
  });

  it("covers the current quarter and month only", () => {
    const [, quarter, month] = computePace(collected, [], TODAY);
    expect(quarter.label).toBe("Q4 2026");
    expect(quarter.range).toBe("Oct 1 – Dec 16");
    expect(quarter.collected).toBe(800);
    expect(quarter.priorToDate).toBe(300);
    expect(quarter.priorFull).toBe(1000);
    expect(month.label).toBe("Dec 2026");
    expect(month.range).toBe("Dec 1 – 16");
    expect(month.collected).toBe(300);
    expect(month.priorToDate).toBe(200);
    expect(month.priorFull).toBe(900);
  });

  it("has no percentage when nothing was collected at this point last year", () => {
    const [year] = computePace([row(2026, 2, 1, 500)], [], TODAY);
    expect(year.deltaPct).toBeNull();
  });

  it("counts what is still scheduled for the rest of each period", () => {
    const forecast = [
      row(2026, 12, 15, 5000), // already late: not "ahead"
      row(2026, 12, 20, 400),
      row(2027, 1, 15, 1350), // next year: outside every current period
    ];
    const [year, quarter, month] = computePace([], forecast, TODAY);
    expect(year.dueAhead).toBe(400);
    expect(quarter.dueAhead).toBe(400);
    expect(month.dueAhead).toBe(400);
  });

  it("handles Feb 29 by comparing with Feb 28 a year earlier", () => {
    const [year] = computePace([row(2027, 2, 28, 100), row(2028, 2, 20, 50)], [], "2028-02-29");
    expect(year.priorToDate).toBe(100);
    expect(year.collected).toBe(50);
  });
});

describe("summarizeYears", () => {
  it("splits each year into collected, due ahead and past due, oldest first", () => {
    const years = summarizeYears(
      [row(2025, 5, 1, 900), row(2026, 5, 1, 1000)],
      [row(2026, 10, 15, 3000), row(2026, 12, 20, 400), row(2027, 1, 15, 1350)],
      TODAY
    );
    expect(years).toEqual([
      { year: 2025, collected: 900, dueAhead: 0, pastDue: 0 },
      { year: 2026, collected: 1000, dueAhead: 400, pastDue: 3000 },
      { year: 2027, collected: 0, dueAhead: 1350, pastDue: 0 },
    ]);
  });
});
