import { NextResponse } from "next/server";
import { Document, Page, Text, View, Image, StyleSheet, renderToBuffer } from "@react-pdf/renderer";
import { getMyRole } from "@/lib/profile";
import { canBuildQuotes } from "@/lib/permissions";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  buildResidentialFurnitureContract,
  buildCommercialContract,
  type ContractDocument,
} from "@/lib/contracts/schedules";
import { getLogoBuffer } from "@/lib/pdf/logo";
import { COMPANY_INFO } from "@/lib/pdf/companyInfo";
import { contentHash, serveStoredOrGenerate } from "@/lib/pdf/store";
import { clientVisibleLineItems } from "@/lib/quotes/pdfScope";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const styles = StyleSheet.create({
  page: { padding: 40, fontSize: 10, fontFamily: "Helvetica", lineHeight: 1.4 },
  topRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16 },
  logo: { width: 150 },
  preparedFor: { alignItems: "flex-end" },
  boldLabel: { fontFamily: "Helvetica-Bold", fontSize: 10, marginBottom: 4 },
  clientNameText: { fontFamily: "Helvetica-Bold", fontSize: 11, marginBottom: 2, textAlign: "right" },
  rightText: { fontSize: 10, textAlign: "right", color: "#333", marginBottom: 1 },
  siteLabel: { marginTop: 8 },
  companyBlock: { marginBottom: 14 },
  companyLine: { fontSize: 10, marginBottom: 3 },
  title: { fontSize: 16, marginBottom: 4 },
  subtitle: { fontSize: 10, color: "#666", marginBottom: 20 },
  scheduleTitle: { fontSize: 13, marginBottom: 10, textTransform: "uppercase" },
  body: { fontSize: 10, marginBottom: 8 },
  scheduleListItem: { fontSize: 10, marginBottom: 3 },
  signatureBlock: { marginTop: 30 },
  signatureLine: { borderBottomWidth: 0.5, borderBottomColor: "#000", width: 260, marginTop: 24, marginBottom: 4 },
});

function fmtUsd(n: number): string {
  return n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
}

function cityLine(city: string | null, state: string | null, zip: string | null): string {
  return [city, [state, zip].filter(Boolean).join(" ")].filter(Boolean).join(", ");
}

/** A general contractor's contract is addressed to the contractor; the homeowner's address is the project site. */
interface ProjectSite {
  address: string | null;
  city: string | null;
  state: string | null;
  zip: string | null;
}

function ContractPdf({
  logo,
  clientName,
  clientEmail,
  clientPhone,
  clientAddress,
  clientCity,
  clientState,
  clientZip,
  projectSite,
  projectName,
  doc,
  initialPaymentLine,
}: {
  logo: Buffer;
  clientName: string;
  clientEmail: string | null;
  clientPhone: string | null;
  clientAddress: string | null;
  clientCity: string | null;
  clientState: string | null;
  clientZip: string | null;
  projectSite?: ProjectSite;
  projectName: string;
  doc: ContractDocument;
  initialPaymentLine: string;
}) {
  return (
    <Document>
      <Page size="LETTER" style={styles.page}>
        <View style={styles.topRow}>
          <Image src={logo} style={styles.logo} />
          <View style={styles.preparedFor}>
            <Text style={styles.boldLabel}>Prepared for:</Text>
            <Text style={styles.clientNameText}>{clientName}</Text>
            {projectSite ? (
              (projectSite.address || projectSite.city || projectSite.state || projectSite.zip) && (
                <>
                  <Text style={[styles.boldLabel, styles.siteLabel]}>Project site:</Text>
                  {projectSite.address && <Text style={styles.rightText}>{projectSite.address}</Text>}
                  {(projectSite.city || projectSite.state || projectSite.zip) && (
                    <Text style={styles.rightText}>{cityLine(projectSite.city, projectSite.state, projectSite.zip)}</Text>
                  )}
                </>
              )
            ) : (
              <>
                {clientAddress && <Text style={styles.rightText}>{clientAddress}</Text>}
                {(clientCity || clientState || clientZip) && (
                  <Text style={styles.rightText}>{cityLine(clientCity, clientState, clientZip)}</Text>
                )}
                {clientPhone && <Text style={styles.rightText}>Tel: {clientPhone}</Text>}
                {clientEmail && <Text style={styles.rightText}>Email: {clientEmail}</Text>}
              </>
            )}
          </View>
        </View>

        <View style={styles.companyBlock}>
          <Text style={styles.companyLine}>
            <Text style={styles.boldLabel}>Email: </Text>
            {COMPANY_INFO.email}
          </Text>
          <Text style={styles.companyLine}>
            <Text style={styles.boldLabel}>Tel: </Text>
            {COMPANY_INFO.phone}
          </Text>
          <Text style={styles.companyLine}>
            <Text style={styles.boldLabel}>Business Hours: </Text>
            {COMPANY_INFO.hours}
          </Text>
        </View>

        <Text style={styles.title}>Below the Trusses — Design Services Agreement</Text>
        <Text style={styles.subtitle}>{projectName}</Text>
        <Text style={styles.body}>
          This letter, including all of the schedules referenced in this letter (our "Agreement") confirms our
          understanding concerning the interior design services to be rendered by our firm Below the Trusses (the
          "Designer" or "us") with respect to your project (the "Project").
        </Text>
        <Text style={[styles.body, { marginTop: 10, marginBottom: 6 }]}>{doc.scheduleListTitle}</Text>
        {doc.schedules.map((s) => (
          <Text key={s.letter} style={styles.scheduleListItem}>
            Schedule {s.letter} — "{s.title}"
          </Text>
        ))}
        <Text style={[styles.body, { marginTop: 14 }]}>{initialPaymentLine}</Text>

        <View style={styles.signatureBlock}>
          <Text>AGREED AND ACCEPTED:</Text>
          <View style={styles.signatureLine} />
          <Text>By (Client)                                          Date</Text>
          <View style={styles.signatureLine} />
          <Text>By: Amy Oliveti, Owner, Below the Trusses     Date</Text>
        </View>
      </Page>

      {doc.schedules.map((s) => (
        <Page key={s.letter} size="LETTER" style={styles.page}>
          <Text style={styles.scheduleTitle}>
            Schedule {s.letter} — {s.title}
          </Text>
          {s.body.split("\n\n").map((para, i) => (
            <Text key={i} style={styles.body}>
              {para}
            </Text>
          ))}
        </Page>
      ))}
    </Document>
  );
}

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const role = await getMyRole();
  if (!canBuildQuotes(role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const supabase = await createClient();

  const { data: contract, error } = await supabase
    .from("contracts")
    .select(
      "id, project_id, quote_id, template_variant, discount_type, discount_value, pm_hourly_rate, pm_estimated_hours, design_fee_total, payment3_amount, payment4_amount, created_at"
    )
    .eq("id", id)
    .maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!contract) return NextResponse.json({ error: "Contract not found." }, { status: 404 });

  // The scope is the quote the client accepted; older contracts that never recorded one use the project's latest.
  const quoteQuery = supabase
    .from("quotes")
    .select("id, quote_line_items(section, task_name, hours), leads(email, phone, address, city, state, zip)");

  const [projectRes, milestonesRes, quoteLineItemsRes] = await Promise.all([
    supabase
      .from("projects")
      .select("name, type, state, hourly_rate, furniture_commission_rate, clients(name, is_general_contractor)")
      .eq("id", contract.project_id)
      .maybeSingle(),
    supabase.from("milestones").select("name, due_date, amount_due, sequence_order").eq("project_id", contract.project_id).order("sequence_order"),
    (contract.quote_id
      ? quoteQuery.eq("id", contract.quote_id)
      : quoteQuery.eq("project_id", contract.project_id).order("created_at", { ascending: false }).limit(1)
    ).maybeSingle(),
  ]);
  if (projectRes.error) return NextResponse.json({ error: projectRes.error.message }, { status: 500 });
  if (!projectRes.data) return NextResponse.json({ error: "Project not found." }, { status: 404 });

  const project = projectRes.data;
  const client = Array.isArray(project.clients) ? project.clients[0] : project.clients;
  const clientName = client?.name ?? "Client";
  const lead = Array.isArray(quoteLineItemsRes.data?.leads) ? quoteLineItemsRes.data.leads[0] : quoteLineItemsRes.data?.leads;
  // The homeowner's contact details aren't the contractor's, so a contractor's contract shows only the site.
  const isGeneralContractor = client?.is_general_contractor === true;
  const clientEmail = isGeneralContractor ? null : lead?.email ?? null;
  const clientPhone = isGeneralContractor ? null : lead?.phone ?? null;
  const clientAddress = isGeneralContractor ? null : lead?.address ?? null;
  const clientCity = isGeneralContractor ? null : lead?.city ?? null;
  const clientState = isGeneralContractor ? null : lead?.state ?? null;
  const clientZip = isGeneralContractor ? null : lead?.zip ?? null;
  const projectSite: ProjectSite | undefined = isGeneralContractor
    ? { address: lead?.address ?? null, city: lead?.city ?? null, state: lead?.state ?? null, zip: lead?.zip ?? null }
    : undefined;

  const scopeLines = clientVisibleLineItems(
    (quoteLineItemsRes.data?.quote_line_items ?? []) as { section: string; task_name: string; hours: number }[]
  )
    .filter((li) => li.hours > 0)
    .map((li) => `${li.task_name} (${li.hours} hrs)`);
  const scopeOfWork = scopeLines.length > 0 ? scopeLines.join("\n") : "See attached scope of work.";

  const paymentScheduleLines = (milestonesRes.data ?? [])
    .map((m) => `${m.name}: ${fmtUsd(m.amount_due ?? 0)}${m.due_date ? ` (due ${m.due_date})` : ""}`)
    .join("\n");

  const hourlyRate = fmtUsd(project.hourly_rate ?? 200);
  const pmFeeClause = contract.pm_hourly_rate
    ? `Project Management. Project Management services, when engaged by you, are billed hourly at our Project Management rate of ${fmtUsd(
        contract.pm_hourly_rate
      )} per hour, in addition to the Design Fee.`
    : "";

  const designFeeTotal = contract.design_fee_total ?? 0;
  const designFeeAmount = fmtUsd(designFeeTotal);
  const purchasingFeePercent = String(Math.round((project.furniture_commission_rate ?? 0.2) * 100));

  let doc: ContractDocument;
  if (contract.template_variant === "Commercial") {
    doc = buildCommercialContract({
      agreementDate: new Date(contract.created_at).toLocaleDateString(),
      clientName,
      projectAddress: "[Project Address]",
      scopeOfWork,
      designFeeWords: designFeeAmount,
      designFeeAmount,
      paymentScheduleLines,
      hourlyRate,
      pmFeeClause,
    });
  } else {
    doc = buildResidentialFurnitureContract({
      scopeOfWork,
      budget: designFeeAmount,
      designFeeWords: designFeeAmount,
      designFeeAmount,
      paymentScheduleLines,
      hourlyRate,
      pmFeeClause,
      includeFurnitureSchedules: contract.template_variant === "Furniture",
      purchasingFeePercent,
    });
  }

  const firstMilestone = (milestonesRes.data ?? [])[0];
  const initialPaymentLine = firstMilestone
    ? `We ask that you confirm the foregoing by signing and returning a copy of this letter together with the sum of ${fmtUsd(
        firstMilestone.amount_due ?? 0
      )}, representing "${firstMilestone.name}."`
    : "We ask that you confirm the foregoing by signing and returning a copy of this letter.";

  const pdfProps = {
    clientName,
    clientEmail,
    clientPhone,
    clientAddress,
    clientCity,
    clientState,
    clientZip,
    ...(projectSite ? { projectSite } : {}),
    projectName: project.name,
    doc,
    initialPaymentLine,
  };

  return serveStoredOrGenerate({
    db: supabase,
    admin: createAdminClient(),
    kind: "contract",
    ownerId: id,
    projectId: contract.project_id,
    contentHash: contentHash(pdfProps),
    total: contract.design_fee_total,
    forceNew: new URL(request.url).searchParams.get("new") === "1",
    reuseWhileStored: true,
    render: () => renderToBuffer(<ContractPdf logo={getLogoBuffer()} {...pdfProps} />),
  });
}
