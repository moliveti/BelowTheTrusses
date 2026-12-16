import { describe, expect, it } from "vitest";
import { carryOverFor, computeCarryOver, totalPastDue, type CarryOverMilestone, type DateChange } from "./carryover";

const TODAY = "2026-12-16";

function milestone(over: Partial<CarryOverMilestone> & { id: string }): CarryOverMilestone {
  return {
    projectId: "p1",
    projectName: "Rebecca Livingston",
    name: "Oct 2026 Payment",
    dueDate: "2026-12-15",
    amountDue: 1350,
    paidDate: null,
    amountPaid: null,
    ...over,
  };
}

function change(over: Partial<DateChange> & { milestoneId: string }): DateChange {
  return {
    oldDueDate: "2026-12-15",
    newDueDate: "2027-01-15",
    amountOutstanding: 1350,
    changedAt: "2026-12-10T12:00:00Z",
    ...over,
  };
}

describe("computeCarryOver", () => {
  it("counts a payment moved from one year into the next", () => {
    const result = computeCarryOver(
      [milestone({ id: "m1", dueDate: "2027-01-15" })],
      [change({ milestoneId: "m1" })],
      TODAY
    );
    const boundary = carryOverFor(result, 2026)!;
    expect(boundary.toYear).toBe(2027);
    expect(boundary.pushed).toEqual({ amount: 1350, count: 1 });
    expect(boundary.items[0]).toMatchObject({ kind: "pushed", originalDue: "2026-12-15", currentDue: "2027-01-15", amount: 1350 });
  });

  it("ignores a move that stays inside the same year", () => {
    const result = computeCarryOver(
      [milestone({ id: "m1", dueDate: "2026-12-31" })],
      [change({ milestoneId: "m1", newDueDate: "2026-12-31" })],
      TODAY
    );
    expect(carryOverFor(result, 2026)!.pushed.count).toBe(0);
  });

  it("cancels out when a payment is pushed into next year and then moved back", () => {
    const result = computeCarryOver(
      [milestone({ id: "m1", dueDate: "2026-12-20" })],
      [
        change({ milestoneId: "m1", changedAt: "2026-12-10T00:00:00Z" }),
        change({ milestoneId: "m1", oldDueDate: "2027-01-15", newDueDate: "2026-12-20", changedAt: "2026-12-12T00:00:00Z" }),
      ],
      TODAY
    );
    expect(carryOverFor(result, 2026)!.pushed).toEqual({ amount: 0, count: 0 });
  });

  it("counts a payment once, from where it started, when it moves several times", () => {
    const result = computeCarryOver(
      [milestone({ id: "m1", dueDate: "2027-02-01" })],
      [
        change({ milestoneId: "m1", oldDueDate: "2026-10-01", newDueDate: "2026-12-15", changedAt: "2026-10-20T00:00:00Z", amountOutstanding: 500 }),
        change({ milestoneId: "m1", oldDueDate: "2026-12-15", newDueDate: "2027-01-15", changedAt: "2026-12-10T00:00:00Z", amountOutstanding: 500 }),
        change({ milestoneId: "m1", oldDueDate: "2027-01-15", newDueDate: "2027-02-01", changedAt: "2026-12-14T00:00:00Z", amountOutstanding: 500 }),
      ],
      TODAY
    );
    const boundary = carryOverFor(result, 2026)!;
    expect(boundary.pushed).toEqual({ amount: 500, count: 1 });
    expect(boundary.items[0].originalDue).toBe("2026-10-01");
  });

  it("counts a payment pushed two years across both boundaries", () => {
    const result = computeCarryOver(
      [milestone({ id: "m1", dueDate: "2028-03-01" })],
      [change({ milestoneId: "m1", newDueDate: "2028-03-01" })],
      TODAY
    );
    expect(carryOverFor(result, 2026)!.pushed.count).toBe(1);
    expect(carryOverFor(result, 2027)!.pushed.count).toBe(1);
  });

  it("does not count a move made after the payment was already fully paid", () => {
    const result = computeCarryOver(
      [milestone({ id: "m1", dueDate: "2027-01-15", paidDate: "2026-12-01", amountPaid: 1350 })],
      [change({ milestoneId: "m1", amountOutstanding: 0 })],
      TODAY
    );
    expect(carryOverFor(result, 2026)!.pushed.count).toBe(0);
  });

  it("ignores a first-time date (no previous date to move from)", () => {
    const result = computeCarryOver(
      [milestone({ id: "m1", dueDate: "2027-01-15" })],
      [change({ milestoneId: "m1", oldDueDate: null })],
      TODAY
    );
    expect(carryOverFor(result, 2026)!.pushed.count).toBe(0);
  });

  it("counts a payment due in one year but collected in the next, with no history needed", () => {
    const result = computeCarryOver(
      [milestone({ id: "m1", name: "December", dueDate: "2025-12-15", paidDate: "2026-11-23", amountPaid: 500, amountDue: 500 })],
      [],
      TODAY
    );
    const boundary = carryOverFor(result, 2025)!;
    expect(boundary.toYear).toBe(2026);
    expect(boundary.paidLate).toEqual({ amount: 500, count: 1 });
    expect(boundary.pushed.count).toBe(0);
  });

  it("does not call a payment collected in the same year late, or a refund", () => {
    const result = computeCarryOver(
      [
        milestone({ id: "m1", dueDate: "2026-10-01", paidDate: "2026-11-01", amountPaid: 500, amountDue: 500 }),
        milestone({ id: "m2", dueDate: "2025-12-10", paidDate: "2026-01-05", amountPaid: -2185, amountDue: -2185 }),
      ],
      [],
      TODAY
    );
    expect(carryOverFor(result, 2026)!.paidLate.count).toBe(0);
    expect(carryOverFor(result, 2025)).toBeNull();
  });

  it("flags unpaid payments already past due in the current year", () => {
    const result = computeCarryOver(
      [
        milestone({ id: "late", dueDate: "2026-10-15", amountDue: 3500 }),
        milestone({ id: "partly", dueDate: "2026-11-01", amountDue: 1000, amountPaid: 400 }),
        milestone({ id: "upcoming", dueDate: "2026-12-31", amountDue: 900 }),
        milestone({ id: "paid", dueDate: "2026-09-01", amountDue: 700, amountPaid: 700, paidDate: "2026-09-02" }),
        milestone({ id: "next-year", dueDate: "2027-02-01", amountDue: 800 }),
      ],
      [],
      TODAY
    );
    expect(carryOverFor(result, 2026)!.pastDue).toEqual({ amount: 4100, count: 2 });
  });

  it("keeps unpaid payments from an earlier year visible once the new year starts", () => {
    const result = computeCarryOver(
      [
        milestone({ id: "old", dueDate: "2026-11-01", amountDue: 2000 }),
        milestone({ id: "now", dueDate: "2027-01-10", amountDue: 300 }),
      ],
      [],
      "2027-01-15"
    );
    expect(carryOverFor(result, 2026)!.pastDue).toEqual({ amount: 2000, count: 1 });
    expect(carryOverFor(result, 2027)!.pastDue).toEqual({ amount: 300, count: 1 });
    expect(totalPastDue(result)).toEqual({ amount: 2300, count: 2 });
  });

  it("always includes the current year into the next, even when empty, newest boundary first", () => {
    const empty = computeCarryOver([], [], TODAY);
    expect(empty.years).toHaveLength(1);
    expect(empty.years[0]).toMatchObject({ fromYear: 2026, toYear: 2027 });

    const withHistory = computeCarryOver(
      [milestone({ id: "m1", dueDate: "2025-12-15", paidDate: "2026-11-23", amountPaid: 500, amountDue: 500 })],
      [],
      TODAY
    );
    expect(withHistory.years.map((y) => y.fromYear)).toEqual([2026, 2025]);
  });

  it("lists the biggest items first", () => {
    const result = computeCarryOver(
      [
        milestone({ id: "small", dueDate: "2026-10-01", amountDue: 100 }),
        milestone({ id: "big", dueDate: "2026-10-01", amountDue: 5000 }),
      ],
      [],
      TODAY
    );
    expect(carryOverFor(result, 2026)!.items.map((i) => i.milestoneId)).toEqual(["big", "small"]);
  });
});
