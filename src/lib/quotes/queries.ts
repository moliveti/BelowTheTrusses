import { createClient } from "@/lib/supabase/server";
import type { Quote, QuoteSummary, SelectionCatalogItem } from "./types";
import { QUOTE_SUMMARY_COLUMNS, toQuoteSummary } from "./summary";

export async function getSelectionCatalog(): Promise<SelectionCatalogItem[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("selection_catalog")
    .select("id, category, item_name, default_hours, sequence_order")
    .eq("active", true)
    .order("sequence_order");
  if (error) throw new Error(`selection_catalog: ${error.message}`);
  return (data ?? []).map((r) => ({
    id: r.id,
    category: r.category,
    itemName: r.item_name,
    defaultHours: r.default_hours,
    sequenceOrder: r.sequence_order,
  }));
}

/**
 * Every live quote per lead (a lead can be quoted up to three ways), oldest first,
 * so the Leads table can list each option with its amount and a persistent PDF link
 * -- not just right after creating it in the current session. Quotes replaced by
 * the one the client accepted ("superseded") are left out.
 */
export async function getQuotesByLead(): Promise<Record<string, QuoteSummary[]>> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("quotes")
    .select(QUOTE_SUMMARY_COLUMNS)
    .neq("status", "superseded")
    .order("created_at", { ascending: true });
  if (error) throw new Error(`quotes: ${error.message}`);

  const byLead: Record<string, QuoteSummary[]> = {};
  for (const row of data ?? []) {
    (byLead[row.lead_id] ??= []).push(toQuoteSummary(row));
  }
  return byLead;
}

/** Every live quote for a project, oldest first -- more than one when the lead was quoted several ways and the client hasn't chosen yet. */
export async function getQuotesForProject(projectId: string): Promise<Quote[]> {
  const supabase = await createClient();
  const { data: quotes, error } = await supabase
    .from("quotes")
    .select(
      "id, lead_id, project_id, project_type, status, discount_type, discount_value, pm_hourly_rate, pm_estimated_hours, subtotal, total, pdf_storage_path, billing_method, fee_cap, option_label, created_at"
    )
    .eq("project_id", projectId)
    .neq("status", "superseded")
    .order("created_at", { ascending: true });
  if (error) throw new Error(`quotes: ${error.message}`);

  return Promise.all(
    (quotes ?? []).map(async (quote): Promise<Quote> => {
      const [lineItemsRes, selectionsRes] = await Promise.all([
        supabase
          .from("quote_line_items")
          .select("id, section, task_name, hours, rate, amount, sequence_order")
          .eq("quote_id", quote.id)
          .order("sequence_order"),
        supabase
          .from("quote_selections")
          .select("id, catalog_item_id, qty, hours, selection_catalog(category, item_name)")
          .eq("quote_id", quote.id),
      ]);
      if (lineItemsRes.error) throw new Error(`quote_line_items: ${lineItemsRes.error.message}`);
      if (selectionsRes.error) throw new Error(`quote_selections: ${selectionsRes.error.message}`);

      return {
        id: quote.id,
        leadId: quote.lead_id,
        projectId: quote.project_id,
        projectType: quote.project_type,
        status: quote.status,
        discountType: quote.discount_type,
        discountValue: quote.discount_value,
        pmHourlyRate: quote.pm_hourly_rate,
        pmEstimatedHours: quote.pm_estimated_hours,
        subtotal: quote.subtotal,
        total: quote.total,
        pdfStoragePath: quote.pdf_storage_path,
        billingMethod: quote.billing_method,
        feeCap: quote.fee_cap,
        optionLabel: quote.option_label,
        createdAt: quote.created_at,
        lineItems: (lineItemsRes.data ?? []).map((li) => ({
          id: li.id,
          section: li.section,
          taskName: li.task_name,
          hours: li.hours,
          rate: li.rate,
          amount: li.amount,
          sequenceOrder: li.sequence_order,
        })),
        selections: (selectionsRes.data ?? []).map((s) => {
          const catalog = Array.isArray(s.selection_catalog) ? s.selection_catalog[0] : s.selection_catalog;
          return {
            id: s.id,
            catalogItemId: s.catalog_item_id,
            category: catalog?.category ?? "",
            itemName: catalog?.item_name ?? "",
            qty: s.qty,
            hours: s.hours,
          };
        }),
      };
    })
  );
}
