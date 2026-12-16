import { createClient } from "@/lib/supabase/server";
import type { PaymentRow } from "./types";

/** Every payment milestone across every project, for the standalone Payment Schedules page. No active-only filter — the whole schedule should be visible, filtered client-side if wanted. */
export async function getAllPaymentSchedule(): Promise<PaymentRow[]> {
  const supabase = await createClient();
  const [milestonesRes, changesRes] = await Promise.all([
    supabase
      .from("milestones")
      .select("id, project_id, name, due_date, amount_due, paid_date, amount_paid, status, projects(name, active, clients(name))")
      .order("due_date", { ascending: true, nullsFirst: false }),
    supabase
      .from("milestone_date_changes")
      .select("milestone_id, old_due_date")
      .not("old_due_date", "is", null)
      .order("changed_at", { ascending: true }),
  ]);
  if (milestonesRes.error) throw new Error(`milestones (payment schedule): ${milestonesRes.error.message}`);
  // The history is an extra; the schedule itself still loads without it.
  if (changesRes.error) console.error(`milestone_date_changes: ${changesRes.error.message}`);

  // The earliest recorded previous date is where the payment started out.
  const originalDue = new Map<string, string>();
  for (const c of changesRes.data ?? []) {
    if (!originalDue.has(c.milestone_id)) originalDue.set(c.milestone_id, c.old_due_date as string);
  }

  return (milestonesRes.data ?? []).map((m) => {
    const project = Array.isArray(m.projects) ? m.projects[0] : m.projects;
    const client = project ? (Array.isArray(project.clients) ? project.clients[0] : project.clients) : null;
    return {
      id: m.id,
      projectId: m.project_id,
      projectName: project?.name ?? "Unknown project",
      clientName: client?.name ?? "Unknown",
      projectActive: project?.active ?? false,
      name: m.name,
      dueDate: m.due_date,
      amountDue: m.amount_due,
      paidDate: m.paid_date,
      amountPaid: m.amount_paid,
      status: m.status,
      originalDueDate: originalDue.get(m.id) ?? null,
    };
  });
}
