import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getDashboardData } from "@/lib/dashboard/queries";
import { getCarryOver } from "@/lib/dashboard/carryOverQueries";
import {
  getAllActiveProjectOptions,
  getAllSubcontractorOptions,
  getAllTimeEntriesForAdmin,
  getProjectSubcontractorAssignments,
  getSubcontractorRates,
} from "@/lib/hours/queries";
import { getProjectsIndex } from "@/lib/projects/queries";
import { getClientsIndex, getAllClientOptions } from "@/lib/clients/queries";
import { getAllPaymentSchedule } from "@/lib/payments/queries";
import { getLeads } from "@/lib/leads/queries";
import { getMilestoneTemplates } from "@/lib/milestoneTemplates/queries";
import { getSelectionCatalog, getQuotesByLead } from "@/lib/quotes/queries";
import { getTeamMembers } from "@/lib/admin/queries";
import { getActiveRecommendations, getWeeklyExtras } from "@/lib/intelligence/queries";
import { getBackupHistory, getCurrentCycleStatus } from "@/lib/backup/queries";
import { currentBackupCycleDate } from "@/lib/backup/cycle";
import { getOpportunities, getMarketIntelLeads, getLatestMarketIntelRun } from "@/lib/government/queries";
import { getMyRole } from "@/lib/profile";
import { Dashboard } from "@/components/dashboard/Dashboard";

export default async function HomePage() {
  const role = await getMyRole();
  if (role === "subcontractor") {
    redirect("/hours");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [
    data,
    carryOver,
    timeEntries,
    subcontractors,
    activeProjects,
    assignments,
    projects,
    clients,
    clientOptions,
    payments,
    rates,
    leads,
    milestoneTemplates,
    selectionCatalog,
    quotesByLeadId,
    team,
    opportunities,
    marketIntelLeads,
    marketIntelRun,
  ] = await Promise.all([
    getDashboardData(),
    getCarryOver(),
    getAllTimeEntriesForAdmin(),
    getAllSubcontractorOptions(),
    getAllActiveProjectOptions(),
    getProjectSubcontractorAssignments(),
    getProjectsIndex(),
    getClientsIndex(),
    getAllClientOptions(),
    getAllPaymentSchedule(),
    getSubcontractorRates(),
    getLeads(),
    getMilestoneTemplates(),
    getSelectionCatalog(),
    role === "owner" ? getQuotesByLead() : Promise.resolve({}),
    role === "owner" ? getTeamMembers() : Promise.resolve([]),
    getOpportunities(),
    getMarketIntelLeads(),
    getLatestMarketIntelRun(),
  ]);

  // Reuses the leads/dashboard/projects/time-entry data already fetched
  // above rather than re-querying them inside the intelligence layer.
  const intelligenceInputs = { leads, dashboardData: data, projects, timeEntries };
  const recommendations = await getActiveRecommendations(intelligenceInputs);
  const weeklyExtras = getWeeklyExtras(intelligenceInputs);
  const { history: backupHistory, cycle: currentBackupCycle } = role === "owner"
    ? await Promise.all([getBackupHistory(), getCurrentCycleStatus()]).then(([history, cycle]) => ({ history, cycle }))
    : { history: [], cycle: { cycleDate: currentBackupCycleDate(new Date()), validBackup: null, hasActiveRun: false, hasFailedAttempt: false, isOverdue: false } };

  return (
    <Dashboard
      data={data}
      carryOver={carryOver}
      userEmail={user?.email}
      contractedWork={{ timeEntries, subcontractors, activeProjects, assignments, rates }}
      projects={projects}
      clients={clients}
      clientOptions={clientOptions}
      payments={payments}
      leads={leads}
      milestoneTemplates={milestoneTemplates}
      selectionCatalog={selectionCatalog}
      quotesByLeadId={quotesByLeadId}
      role={role}
      team={team}
      recommendations={recommendations}
      weeklyExtras={weeklyExtras}
      backupHistory={backupHistory}
      currentBackupCycle={currentBackupCycle}
      opportunities={opportunities}
      marketIntelLeads={marketIntelLeads}
      marketIntelRun={marketIntelRun}
    />
  );
}
