import { createClient } from "@/lib/supabase/server";
import { computeCarryOver, type CarryOver, type CarryOverMilestone, type DateChange } from "./carryover";

/** Today's date where the business is, so New Year's Eve evening isn't already next year. */
function todayInEastern(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date());
}

/** Every payment's current state plus the recorded history of its due date, folded into year-to-year carry-over. */
export async function getCarryOver(today: string = todayInEastern()): Promise<CarryOver> {
  const supabase = await createClient();
  const [milestonesRes, changesRes] = await Promise.all([
    supabase
      .from("milestones")
      .select("id, project_id, name, due_date, amount_due, paid_date, amount_paid, projects!inner(name)")
      .not("due_date", "is", null),
    supabase.from("milestone_date_changes").select("milestone_id, old_due_date, new_due_date, amount_outstanding, changed_at"),
  ]);
  if (milestonesRes.error) throw new Error(`milestones (carry-over): ${milestonesRes.error.message}`);

  // The history table is new; if it isn't there yet the dashboard still works on the
  // part that needs no history (paid late, past due) rather than failing to load.
  if (changesRes.error) console.error(`milestone_date_changes: ${changesRes.error.message}`);

  const milestones: CarryOverMilestone[] = (milestonesRes.data ?? []).map((m) => {
    const project = Array.isArray(m.projects) ? m.projects[0] : m.projects;
    return {
      id: m.id,
      projectId: m.project_id,
      projectName: project?.name ?? "Unknown project",
      name: m.name,
      dueDate: m.due_date,
      amountDue: m.amount_due,
      paidDate: m.paid_date,
      amountPaid: m.amount_paid,
    };
  });

  const changes: DateChange[] = (changesRes.data ?? []).map((c) => ({
    milestoneId: c.milestone_id,
    oldDueDate: c.old_due_date,
    newDueDate: c.new_due_date,
    amountOutstanding: Number(c.amount_outstanding),
    changedAt: c.changed_at,
  }));

  return computeCarryOver(milestones, changes, today);
}
