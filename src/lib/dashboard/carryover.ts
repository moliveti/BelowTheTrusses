/** The first weekly backup. Payment date moves before this were never recorded and can't be recovered. */
export const PAYMENT_HISTORY_STARTS = "2026-08-15";

export interface CarryOverMilestone {
  id: string;
  projectId: string;
  projectName: string;
  name: string;
  dueDate: string | null;
  amountDue: number | null;
  paidDate: string | null;
  amountPaid: number | null;
}

/** One recorded change of a payment's due date (milestone_date_changes). */
export interface DateChange {
  milestoneId: string;
  oldDueDate: string | null;
  newDueDate: string | null;
  /** Still unpaid when the date moved. */
  amountOutstanding: number;
  changedAt: string;
}

export type CarryOverKind =
  /** Rescheduled from this year into a later one. */
  | "pushed"
  /** Due in this year but collected in a later one. */
  | "paid_late"
  /** Still unpaid, already past due, and still counted in this year's forecast. */
  | "past_due";

export interface CarryOverItem {
  milestoneId: string;
  projectId: string;
  projectName: string;
  paymentName: string;
  kind: CarryOverKind;
  /** Where the payment was scheduled before it moved (its own due date for paid-late and past-due). */
  originalDue: string | null;
  currentDue: string | null;
  paidDate: string | null;
  amount: number;
  /** When the move was recorded (pushed only). */
  movedAt: string | null;
}

export interface CarryOverTotal {
  amount: number;
  count: number;
}

/** Everything that crosses the boundary between `fromYear` and `toYear` (= fromYear + 1). */
export interface CarryOverYear {
  fromYear: number;
  toYear: number;
  pushed: CarryOverTotal;
  paidLate: CarryOverTotal;
  pastDue: CarryOverTotal;
  items: CarryOverItem[];
}

export interface CarryOver {
  /** Newest boundary first. The current year into the next is always present, even when empty. */
  years: CarryOverYear[];
}

const yearOf = (date: string | null): number | null => (date ? Number(date.slice(0, 4)) : null);

const outstandingOf = (m: CarryOverMilestone): number => Math.max(0, (m.amountDue ?? 0) - (m.amountPaid ?? 0));

const emptyTotal = (): CarryOverTotal => ({ amount: 0, count: 0 });

/**
 * Revenue that slides from one year into the next, three ways:
 *  - pushed: a payment whose due date was moved into a later year (needs the recorded history;
 *    judged by where it started versus where it sits now, so moving it back cancels out);
 *  - paid late: due in one year, actually collected in a later one (needs no history);
 *  - past due: unpaid and already late, still counted in the year it was due -- the leading indicator of what will bleed.
 */
export function computeCarryOver(milestones: CarryOverMilestone[], changes: DateChange[], today: string): CarryOver {
  const currentYear = Number(today.slice(0, 4));
  const byBoundary = new Map<number, CarryOverItem[]>();
  const add = (boundary: number, item: CarryOverItem) => {
    const list = byBoundary.get(boundary) ?? [];
    list.push(item);
    byBoundary.set(boundary, list);
  };

  const changesByMilestone = new Map<string, DateChange[]>();
  for (const c of changes) {
    const list = changesByMilestone.get(c.milestoneId) ?? [];
    list.push(c);
    changesByMilestone.set(c.milestoneId, list);
  }

  const pushedKeys = new Set<string>();
  for (const m of milestones) {
    const list = changesByMilestone.get(m.id);
    const currentYearOfDue = yearOf(m.dueDate);
    if (!list || currentYearOfDue === null) continue;

    const ordered = [...list].sort((a, b) => a.changedAt.localeCompare(b.changedAt));
    const first = ordered.find((c) => c.oldDueDate);
    if (!first) continue;
    const startYear = yearOf(first.oldDueDate)!;
    if (currentYearOfDue <= startYear) continue;

    // The first move that took it out of its starting year is the one whose unpaid amount counts.
    const crossing = ordered.find((c) => c.newDueDate && yearOf(c.newDueDate)! > startYear) ?? first;
    if (crossing.amountOutstanding <= 0) continue;

    for (let boundary = startYear; boundary < currentYearOfDue; boundary++) {
      pushedKeys.add(`${m.id}:${boundary}`);
      add(boundary, {
        milestoneId: m.id,
        projectId: m.projectId,
        projectName: m.projectName,
        paymentName: m.name,
        kind: "pushed",
        originalDue: first.oldDueDate,
        currentDue: m.dueDate,
        paidDate: m.paidDate,
        amount: crossing.amountOutstanding,
        movedAt: crossing.changedAt,
      });
    }
  }

  for (const m of milestones) {
    const dueYear = yearOf(m.dueDate);
    const paidYear = yearOf(m.paidDate);
    if (dueYear !== null && paidYear !== null && paidYear > dueYear && (m.amountPaid ?? 0) > 0) {
      for (let boundary = dueYear; boundary < paidYear; boundary++) {
        if (pushedKeys.has(`${m.id}:${boundary}`)) continue;
        add(boundary, {
          milestoneId: m.id,
          projectId: m.projectId,
          projectName: m.projectName,
          paymentName: m.name,
          kind: "paid_late",
          originalDue: m.dueDate,
          currentDue: m.dueDate,
          paidDate: m.paidDate,
          amount: m.amountPaid!,
          movedAt: null,
        });
      }
    }

    // Late and unpaid stays on the year it was due, so it is still visible after New Year's if nobody re-dates it.
    const outstanding = outstandingOf(m);
    if (dueYear !== null && dueYear <= currentYear && m.dueDate! < today && outstanding > 0) {
      add(dueYear, {
        milestoneId: m.id,
        projectId: m.projectId,
        projectName: m.projectName,
        paymentName: m.name,
        kind: "past_due",
        originalDue: m.dueDate,
        currentDue: m.dueDate,
        paidDate: null,
        amount: outstanding,
        movedAt: null,
      });
    }
  }

  const boundaries = new Set<number>([...byBoundary.keys(), currentYear]);
  const years: CarryOverYear[] = Array.from(boundaries)
    .sort((a, b) => b - a)
    .map((fromYear) => {
      const items = (byBoundary.get(fromYear) ?? []).sort((a, b) => b.amount - a.amount);
      const totals = { pushed: emptyTotal(), paid_late: emptyTotal(), past_due: emptyTotal() };
      for (const item of items) {
        totals[item.kind].amount += item.amount;
        totals[item.kind].count += 1;
      }
      return { fromYear, toYear: fromYear + 1, pushed: totals.pushed, paidLate: totals.paid_late, pastDue: totals.past_due, items };
    });

  return { years };
}

/** Unpaid, already-late payments across every year they were due in. */
export function totalPastDue(carryOver: CarryOver): CarryOverTotal {
  return carryOver.years.reduce(
    (sum, y) => ({ amount: sum.amount + y.pastDue.amount, count: sum.count + y.pastDue.count }),
    emptyTotal()
  );
}

/** The boundary out of `year` (e.g. 2026 into 2027), or an empty one if nothing crosses it. */
export function carryOverFor(carryOver: CarryOver | null | undefined, year: number): CarryOverYear | null {
  return carryOver?.years.find((y) => y.fromYear === year) ?? null;
}
