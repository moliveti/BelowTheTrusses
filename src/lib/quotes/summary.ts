import type { QuoteBilling } from "./billing";
import type { QuoteSummary } from "./types";

/** The columns a QuoteSummary is read from, shared by the server query and the in-browser reload. */
export const QUOTE_SUMMARY_COLUMNS = "id, lead_id, total, status, option_label, billing_method, created_at";

export interface QuoteSummaryRow {
  id: string;
  total: number | string;
  status: QuoteSummary["status"];
  option_label: string | null;
  billing_method: QuoteBilling;
  created_at: string;
}

export function toQuoteSummary(row: QuoteSummaryRow): QuoteSummary {
  return {
    id: row.id,
    total: Number(row.total),
    status: row.status,
    optionLabel: row.option_label,
    billingMethod: row.billing_method,
    createdAt: row.created_at,
  };
}
