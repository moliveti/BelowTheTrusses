import { describe, expect, it } from "vitest";
import type { DashboardData, RevenueRow } from "./types";
import { computeCarryOver } from "./carryover";
import { computeYoyInsightFacts } from "./insights";

const row = (year: number, month: number, amount: number): RevenueRow => ({
  year,
  month,
  day: 15,
  type: "Residential",
  amount,
  referralSourceId: null,
  projectId: "p1",
  projectName: "Rebecca Livingston",
});

const data: DashboardData = {
  collected: [row(2025, 3, 5000), row(2026, 3, 8000)],
  forecast: [row(2026, 12, 1000), row(2027, 1, 1350), row(2027, 2, 500)],
  referralSources: [],
  sow: [],
};

describe("computeYoyInsightFacts carry-over facts", () => {
  it("reports what is already scheduled for next year", () => {
    const facts = computeYoyInsightFacts(data, 2026);
    expect(facts.nextYear).toBe(2027);
    expect(facts.nextYearScheduledTotal).toBe(1850);
    expect(facts.carryOver).toBeNull();
  });

  it("summarizes what moved into next year and what is past due now", () => {
    const carryOver = computeCarryOver(
      [
        { id: "m1", projectId: "p1", projectName: "Rebecca Livingston", name: "Oct 2026 Payment", dueDate: "2027-01-15", amountDue: 1350, paidDate: null, amountPaid: null },
        { id: "m2", projectId: "p2", projectName: "Genners", name: "Sep 2026 Payment", dueDate: "2026-10-15", amountDue: 500, paidDate: null, amountPaid: null },
      ],
      [{ milestoneId: "m1", oldDueDate: "2026-12-15", newDueDate: "2027-01-15", amountOutstanding: 1350, changedAt: "2026-12-10T00:00:00Z" }],
      "2026-12-16"
    );
    const facts = computeYoyInsightFacts(data, 2026, carryOver);
    expect(facts.carryOver?.movedIntoNextYear).toEqual({ amount: 1350, count: 1 });
    expect(facts.carryOver?.pastDueUnpaid).toEqual({ amount: 500, count: 1 });
    expect(facts.carryOver?.carriedIntoCurrentYearFromPrior).toEqual({ amount: 0, count: 0 });
  });
});
