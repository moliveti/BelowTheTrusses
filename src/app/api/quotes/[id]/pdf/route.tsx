import { NextResponse } from "next/server";
import { Document, Page, Text, View, Image, StyleSheet, renderToBuffer } from "@react-pdf/renderer";
import { getMyRole } from "@/lib/profile";
import { canBuildQuotes } from "@/lib/permissions";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getLogoBuffer } from "@/lib/pdf/logo";
import { COMPANY_INFO } from "@/lib/pdf/companyInfo";
import { contentHash, serveStoredOrGenerate } from "@/lib/pdf/store";
import { clientVisibleLineItems } from "@/lib/quotes/pdfScope";
import { quotePaymentTerms, quoteTotalLabel, type PaymentTerm, type QuoteBilling } from "@/lib/quotes/billing";
import { optionName } from "@/lib/quotes/options";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const styles = StyleSheet.create({
  page: { padding: 40, fontSize: 10, fontFamily: "Helvetica" },
  topRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 18 },
  leftCol: { flexShrink: 1 },
  rightCol: { alignItems: "flex-end" },
  title: { fontFamily: "Helvetica-Bold", fontSize: 16, marginBottom: 2 },
  optionLine: { fontFamily: "Helvetica-Bold", fontSize: 11, marginBottom: 4 },
  siteLabel: { marginTop: 8 },
  validityLine: { fontFamily: "Helvetica-Bold", fontSize: 9, marginBottom: 14 },
  logo: { width: 150, marginBottom: 8 },
  boldLabel: { fontFamily: "Helvetica-Bold", fontSize: 10, marginBottom: 4 },
  clientNameText: { fontFamily: "Helvetica-Bold", fontSize: 10, marginBottom: 2 },
  leftText: { fontSize: 10, color: "#333", marginBottom: 1 },
  rightText: { fontSize: 10, textAlign: "right", color: "#333", marginBottom: 1 },
  companyLine: { fontSize: 9, textAlign: "right", marginBottom: 2 },
  paymentTerms: { marginBottom: 18 },
  paymentTermsLine: { fontSize: 10, marginTop: 4 },
  sectionHeader: { fontSize: 9, textTransform: "uppercase", color: "#888", marginTop: 14, marginBottom: 4 },
  row: { flexDirection: "row", borderBottomWidth: 0.5, borderBottomColor: "#ccc", paddingVertical: 3 },
  taskCol: { flex: 3 },
  totalsBlock: { marginTop: 20, alignItems: "flex-end" },
  totalsRow: { flexDirection: "row", width: 220, justifyContent: "space-between", marginBottom: 2 },
  grandTotal: { fontSize: 13, marginTop: 4 },
});

function fmtUsd(n: number): string {
  return n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
}

/** A general contractor's quote is addressed to the contractor; the homeowner's address is the project site. */
interface BillTo {
  name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  zip: string | null;
  projectName: string;
}

interface QuotePdfProps {
  logo: Buffer;
  leadName: string;
  leadEmail: string | null;
  leadPhone: string | null;
  leadAddress: string | null;
  leadCity: string | null;
  leadState: string | null;
  leadZip: string | null;
  projectType: string;
  createdAt: string;
  lineItems: { section: string; taskName: string; hours: number; rate: number; amount: number }[];
  paymentTerms: PaymentTerm[];
  subtotal: number;
  discountLabel: string | null;
  discountAmount: number;
  pmFeeLabel: string | null;
  pmFeeAmount: number;
  total: number;
  // The fields below are only present when they apply, so a plain quote prints (and hashes) exactly as before.
  /** Which of several quotes this is ("Kitchen only", "Option B"). */
  optionLabel?: string;
  billTo?: BillTo;
  /** "Estimated Total" for hourly quotes. */
  totalLabel?: string;
}

const cityLine = (city: string | null, state: string | null, zip: string | null) =>
  [city, [state, zip].filter(Boolean).join(" ")].filter(Boolean).join(", ");

function QuotePdf(props: QuotePdfProps) {
  const sections = Array.from(new Set(props.lineItems.map((li) => li.section)));
  const { billTo } = props;
  return (
    <Document>
      <Page size="LETTER" style={styles.page}>
        <View style={styles.topRow}>
          <View style={styles.leftCol}>
            <Text style={styles.title}>{props.projectType} Quote</Text>
            {props.optionLabel && <Text style={styles.optionLine}>{props.optionLabel}</Text>}
            <Text style={styles.validityLine}>
              Valid from {new Date(props.createdAt).toLocaleDateString()} for 30 days only.
            </Text>
            <Text style={styles.boldLabel}>Prepared for:</Text>
            {billTo ? (
              <>
                <Text style={styles.clientNameText}>{billTo.name}</Text>
                {billTo.address && <Text style={styles.leftText}>{billTo.address}</Text>}
                {(billTo.city || billTo.state || billTo.zip) && (
                  <Text style={styles.leftText}>{cityLine(billTo.city, billTo.state, billTo.zip)}</Text>
                )}
                {billTo.phone && <Text style={styles.leftText}>Tel: {billTo.phone}</Text>}
                {billTo.email && <Text style={styles.leftText}>Email: {billTo.email}</Text>}
                <Text style={[styles.boldLabel, styles.siteLabel]}>Project:</Text>
                <Text style={styles.leftText}>{billTo.projectName}</Text>
                {(props.leadAddress || props.leadCity || props.leadState || props.leadZip) && (
                  <>
                    <Text style={[styles.boldLabel, styles.siteLabel]}>Project site:</Text>
                    {props.leadAddress && <Text style={styles.leftText}>{props.leadAddress}</Text>}
                    {(props.leadCity || props.leadState || props.leadZip) && (
                      <Text style={styles.leftText}>{cityLine(props.leadCity, props.leadState, props.leadZip)}</Text>
                    )}
                  </>
                )}
              </>
            ) : (
              <>
                <Text style={styles.clientNameText}>{props.leadName}</Text>
                {props.leadAddress && <Text style={styles.leftText}>{props.leadAddress}</Text>}
                {(props.leadCity || props.leadState || props.leadZip) && (
                  <Text style={styles.leftText}>{cityLine(props.leadCity, props.leadState, props.leadZip)}</Text>
                )}
                {props.leadPhone && <Text style={styles.leftText}>Tel: {props.leadPhone}</Text>}
                {props.leadEmail && <Text style={styles.leftText}>Email: {props.leadEmail}</Text>}
              </>
            )}
          </View>
          <View style={styles.rightCol}>
            <Image src={props.logo} style={styles.logo} />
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
        </View>

        <View style={styles.paymentTerms}>
          <Text style={styles.boldLabel}>Payment Terms:</Text>
          {props.paymentTerms.map((term, i) => (
            <Text key={i} style={styles.paymentTermsLine}>
              {term.label}
              {term.amount !== null ? `: ${fmtUsd(term.amount)}` : ""}
            </Text>
          ))}
        </View>

        {sections.map((section) => (
          <View key={section}>
            <Text style={styles.sectionHeader}>{section}</Text>
            {props.lineItems
              .filter((li) => li.section === section)
              .map((li, i) => (
                <View key={i} style={styles.row}>
                  <Text style={styles.taskCol}>{li.taskName}</Text>
                </View>
              ))}
          </View>
        ))}

        <View style={styles.totalsBlock}>
          {(props.discountLabel || props.pmFeeLabel) && (
            <View style={styles.totalsRow}>
              <Text>Subtotal</Text>
              <Text>{fmtUsd(props.subtotal)}</Text>
            </View>
          )}
          {props.discountLabel && (
            <View style={styles.totalsRow}>
              <Text>{props.discountLabel}</Text>
              <Text>-{fmtUsd(props.discountAmount)}</Text>
            </View>
          )}
          {props.pmFeeLabel && (
            <View style={styles.totalsRow}>
              <Text>{props.pmFeeLabel}</Text>
              <Text>{fmtUsd(props.pmFeeAmount)}</Text>
            </View>
          )}
          <Text style={styles.grandTotal}>
            {props.totalLabel ?? "Total"}: {fmtUsd(props.total)}
          </Text>
        </View>
      </Page>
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

  const { data: quote, error } = await supabase
    .from("quotes")
    .select(
      "id, lead_id, project_id, project_type, discount_type, discount_value, pm_hourly_rate, pm_estimated_hours, subtotal, total, billing_method, fee_cap, option_label, created_at, leads(name, email, phone, address, city, state, zip), projects(name, clients(name, email, phone, address, city, state, zip, is_general_contractor))"
    )
    .eq("id", id)
    .maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!quote) return NextResponse.json({ error: "Quote not found." }, { status: 404 });

  // Where this quote sits among the lead's quotes, so an unnamed one can print as "Option B".
  const { data: siblings, error: siblingsError } = await supabase
    .from("quotes")
    .select("id")
    .eq("lead_id", quote.lead_id)
    .order("created_at", { ascending: true });
  if (siblingsError) return NextResponse.json({ error: siblingsError.message }, { status: 500 });
  const position = Math.max(0, (siblings ?? []).findIndex((s) => s.id === id));
  const optionLabel = optionName(quote.option_label, position, siblings?.length ?? 1);

  const { data: lineItems, error: lineItemsError } = await supabase
    .from("quote_line_items")
    .select("section, task_name, hours, rate, amount")
    .eq("quote_id", id)
    .order("sequence_order");
  if (lineItemsError) return NextResponse.json({ error: lineItemsError.message }, { status: 500 });

  const lead = Array.isArray(quote.leads) ? quote.leads[0] : quote.leads;
  const discountAmount = quote.subtotal - (quote.total - (quote.pm_hourly_rate && quote.pm_estimated_hours ? quote.pm_hourly_rate * quote.pm_estimated_hours : 0));
  const pmFeeAmount = quote.pm_hourly_rate && quote.pm_estimated_hours ? quote.pm_hourly_rate * quote.pm_estimated_hours : 0;
  const mappedLineItems = (lineItems ?? []).map((li) => ({
    section: li.section,
    taskName: li.task_name,
    hours: li.hours,
    rate: li.rate,
    amount: li.amount,
  }));
  // Billing choices (hourly, capped) apply to residential quotes only.
  const billing: QuoteBilling = quote.project_type === "Residential" ? quote.billing_method : "Fixed Fee";
  const paymentTerms: PaymentTerm[] = quotePaymentTerms({
    projectType: quote.project_type,
    billing,
    feeCap: quote.fee_cap,
    lineItems: mappedLineItems,
    total: quote.total,
  });

  // A general contractor is the client: the quote goes to them, and the homeowner's address is the site.
  const project = Array.isArray(quote.projects) ? quote.projects[0] : quote.projects;
  const projectClient = project ? (Array.isArray(project.clients) ? project.clients[0] : project.clients) : null;
  const billTo: BillTo | undefined = projectClient?.is_general_contractor
    ? {
        name: projectClient.name,
        email: projectClient.email ?? null,
        phone: projectClient.phone ?? null,
        address: projectClient.address ?? null,
        city: projectClient.city ?? null,
        state: projectClient.state ?? null,
        zip: projectClient.zip ?? null,
        projectName: project.name,
      }
    : undefined;

  // Basic Services stays in the quote and in its totals; it just isn't printed for the client.
  const pdfProps: Omit<QuotePdfProps, "logo"> = {
    leadName: lead?.name ?? "Client",
    leadEmail: lead?.email ?? null,
    leadPhone: lead?.phone ?? null,
    leadAddress: lead?.address ?? null,
    leadCity: lead?.city ?? null,
    leadState: lead?.state ?? null,
    leadZip: lead?.zip ?? null,
    projectType: quote.project_type,
    createdAt: quote.created_at,
    lineItems: clientVisibleLineItems(mappedLineItems),
    paymentTerms,
    subtotal: quote.subtotal,
    discountLabel: quote.discount_type ? (quote.discount_type === "percent" ? `Discount (${quote.discount_value}%)` : "Discount") : null,
    discountAmount,
    pmFeeLabel: pmFeeAmount > 0 ? "Project Management (est.)" : null,
    pmFeeAmount,
    total: quote.total,
    ...(optionLabel ? { optionLabel } : {}),
    ...(billTo ? { billTo } : {}),
    ...(billing !== "Fixed Fee" ? { totalLabel: quoteTotalLabel(billing) } : {}),
  };

  return serveStoredOrGenerate({
    db: supabase,
    admin: createAdminClient(),
    kind: "quote",
    ownerId: id,
    projectId: quote.project_id,
    contentHash: contentHash(pdfProps),
    total: quote.total,
    forceNew: new URL(request.url).searchParams.get("new") === "1",
    reuseWhileStored: false,
    render: () => renderToBuffer(<QuotePdf logo={getLogoBuffer()} {...pdfProps} />),
  });
}
