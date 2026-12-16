"use client";

import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { DashboardData, RevenueMode } from "@/lib/dashboard/types";
import type { CarryOver } from "@/lib/dashboard/carryover";
import type { Assignment, ProjectOption, SubcontractorOption, SubcontractorRates, TimeEntry } from "@/lib/hours/types";
import type { ProjectListItem } from "@/lib/projects/types";
import type { Lead } from "@/lib/leads/types";
import type { MilestoneTemplateGroup } from "@/lib/milestoneTemplates/types";
import type { QuoteSummary, SelectionCatalogItem } from "@/lib/quotes/types";
import { summarizePendingQuotes } from "@/lib/quotes/pipeline";
import type { ClientListItem, ClientOption } from "@/lib/clients/types";
import type { PaymentRow } from "@/lib/payments/types";
import type { TeamMember } from "@/lib/admin/types";
import type { Role } from "@/lib/profile";
import { canBuildQuotes } from "@/lib/permissions";
import type { RecommendationRow } from "@/lib/intelligence/queries";
import type { Signal } from "@/lib/intelligence/types";
import type { BackupRow, CurrentCycleStatus } from "@/lib/backup/queries";
import type { GovernmentOpportunity, MarketIntelLead, MarketIntelRun } from "@/lib/government/types";
import { yearTotal, yoyDeltaPct, referralTotals } from "@/lib/dashboard/aggregate";
import { upcomingRows } from "@/lib/dashboard/pace";
import { FinancialDashboardTab } from "./FinancialDashboardTab";
import { AIAnalyticsTab } from "./AIAnalyticsTab";
import { ReferralsTab } from "./ReferralsTab";
import { SowTab } from "./SowTab";
import { ContractedWorkTab } from "./ContractedWorkTab";
import { ProductivityTab } from "./ProductivityTab";
import { LeadsTab } from "./LeadsTab";
import { TeamTab } from "./TeamTab";
import { TodayTab } from "./TodayTab";
import { ProjectsIndex } from "@/components/projects/ProjectsIndex";
import { ClientsIndex } from "@/components/clients/ClientsIndex";
import { PaymentScheduleTable } from "@/components/payments/PaymentScheduleTable";
import { AppShell } from "@/components/AppShell";
import { TAB_KEYS, type Tab } from "@/components/AppSidebar";

interface ContractedWorkData {
  timeEntries: TimeEntry[];
  subcontractors: SubcontractorOption[];
  activeProjects: ProjectOption[];
  assignments: Assignment[];
  rates: SubcontractorRates[];
}

export function Dashboard({
  data,
  carryOver,
  userEmail,
  contractedWork,
  projects,
  clients,
  clientOptions,
  payments,
  leads,
  milestoneTemplates,
  selectionCatalog,
  quotesByLeadId,
  role,
  team,
  recommendations,
  weeklyExtras,
  backupHistory,
  currentBackupCycle,
  opportunities,
  marketIntelLeads,
  marketIntelRun,
}: {
  data: DashboardData;
  carryOver: CarryOver;
  userEmail: string | undefined;
  contractedWork: ContractedWorkData;
  projects: ProjectListItem[];
  clients: ClientListItem[];
  clientOptions: ClientOption[];
  payments: PaymentRow[];
  leads: Lead[];
  milestoneTemplates: MilestoneTemplateGroup[];
  selectionCatalog: SelectionCatalogItem[];
  quotesByLeadId: Record<string, QuoteSummary[]>;
  role: Role | null;
  team: TeamMember[];
  recommendations: RecommendationRow[];
  weeklyExtras: Signal[];
  backupHistory: BackupRow[];
  currentBackupCycle: CurrentCycleStatus;
  opportunities: GovernmentOpportunity[];
  marketIntelLeads: MarketIntelLead[];
  marketIntelRun: MarketIntelRun | null;
}) {
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");
  const tab: Tab = (TAB_KEYS as string[]).includes(tabParam ?? "") ? (tabParam as Tab) : "financial";

  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  const today = `${currentYear}-${String(currentMonth).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

  const [mode, setMode] = useState<RevenueMode>("revenue");
  // The forecast is what is still ahead: payments already past due are shown separately as
  // late (they will either come in or move to a later year), not as forecast in months that are over.
  const rows = useMemo(
    () => (mode === "revenue" ? data.collected : [...data.collected, ...upcomingRows(data.forecast, today)]),
    [mode, data, today]
  );

  // Quote amounts are owner-only (Amy + Mariano); anyone else gets null and keeps the Business Mix widget.
  // Starting a commercial project is owner-only (Amy + Mariano); clients that already
  // have a commercial project are offered first, busiest first (Carrollton Office Equipment).
  const newCommercial = useMemo(
    () =>
      canBuildQuotes(role)
        ? {
            commercialClients: clients
              .filter((c) => c.types.includes("Commercial"))
              .sort((a, b) => b.projectCount - a.projectCount || a.name.localeCompare(b.name))
              .map(({ id, name }) => ({ id, name })),
            allClients: clientOptions,
            contractors: contractedWork.rates,
          }
        : undefined,
    [role, clients, clientOptions, contractedWork.rates]
  );

  const pendingQuotes = useMemo(
    () => (canBuildQuotes(role) ? summarizePendingQuotes(leads, quotesByLeadId) : null),
    [role, leads, quotesByLeadId]
  );

  const monthStats = useMemo(() => {
    const combined = [...data.collected, ...data.forecast];
    const currentTotal = yearTotal(combined, currentYear);
    const priorTotal = yearTotal(combined, currentYear - 1);
    const topReferral = referralTotals(combined, data.referralSources)[0] ?? null;
    const lifetimeTotal = combined.reduce((s, r) => s + r.amount, 0);
    return {
      yoyDeltaPct: yoyDeltaPct(currentTotal, priorTotal),
      topReferralName: topReferral?.name ?? null,
      topReferralSharePct: topReferral && lifetimeTotal > 0 ? Math.round((topReferral.total / lifetimeTotal) * 100) : null,
    };
  }, [data, currentYear]);

  return (
    <AppShell role={role} userEmail={userEmail}>
      {tab === "today" && (
        <TodayTab
          recommendations={recommendations}
          weeklyExtras={weeklyExtras}
          monthStats={monthStats}
          projects={projects}
          sowRows={data.sow}
          assignments={contractedWork.assignments}
          assignmentProjects={contractedWork.activeProjects}
          assignmentSubcontractors={contractedWork.subcontractors}
        />
      )}
      {tab === "financial" && (
        <FinancialDashboardTab
          rows={rows}
          collectedRows={data.collected}
          forecastRows={data.forecast}
          mode={mode}
          onModeChange={setMode}
          today={today}
          currentYear={currentYear}
          currentMonth={currentMonth}
          carryOver={carryOver}
          pendingQuotes={pendingQuotes}
        />
      )}
      {tab === "ai-analytics" && (
        <AIAnalyticsTab
          collectedRows={data.collected}
          forecastRows={data.forecast}
          currentYear={currentYear}
          opportunities={opportunities}
          leads={marketIntelLeads}
          marketIntelUpdatedAt={
            marketIntelRun
              ? new Date(`${marketIntelRun.weekOf}T00:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" })
              : null
          }
        />
      )}
      {tab === "leads" && (
        <LeadsTab
          leads={leads}
          referralSources={data.referralSources}
          milestoneTemplates={milestoneTemplates}
          selectionCatalog={selectionCatalog}
          clients={clientOptions}
          quotesByLeadId={quotesByLeadId}
          role={role}
        />
      )}
      {tab === "referrals" && (
        <ReferralsTab
          collectedRows={data.collected}
          forecastRows={data.forecast}
          referralSources={data.referralSources}
          mode={mode}
          onModeChange={setMode}
        />
      )}
      {tab === "contracted" && role === "owner" && (
        <ContractedWorkTab
          entries={contractedWork.timeEntries}
          subcontractors={contractedWork.subcontractors}
          activeProjects={contractedWork.activeProjects}
          initialAssignments={contractedWork.assignments}
          rates={contractedWork.rates}
        />
      )}
      {tab === "productivity" && <ProductivityTab entries={contractedWork.timeEntries} projects={projects} payments={payments} />}
      {tab === "projects" && <ProjectsIndex projects={projects} newCommercial={newCommercial} />}
      {tab === "clients" && <ClientsIndex clients={clients} />}
      {tab === "payments" && <PaymentScheduleTable payments={payments} />}
      {tab === "sow" && <SowTab rows={data.sow} />}
      {tab === "team" && role === "owner" && (
        <TeamTab
          team={team}
          subcontractors={contractedWork.subcontractors}
          backupHistory={backupHistory}
          currentBackupCycle={currentBackupCycle}
          marketIntelRun={marketIntelRun}
        />
      )}
    </AppShell>
  );
}
