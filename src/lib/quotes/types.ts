import type { QuoteBilling } from "./billing";

export interface QuoteLineItem {
  id: string;
  section: string;
  taskName: string;
  hours: number;
  rate: number;
  amount: number;
  sequenceOrder: number;
}

export interface QuoteSelection {
  id: string;
  catalogItemId: string;
  category: string;
  itemName: string;
  qty: number;
  hours: number;
}

export interface Quote {
  id: string;
  leadId: string;
  projectId: string;
  projectType: string;
  status: "draft" | "sent" | "accepted" | "superseded";
  discountType: "percent" | "fixed" | null;
  discountValue: number | null;
  pmHourlyRate: number | null;
  pmEstimatedHours: number | null;
  subtotal: number;
  total: number;
  pdfStoragePath: string | null;
  billingMethod: QuoteBilling;
  feeCap: number | null;
  optionLabel: string | null;
  createdAt: string;
  lineItems: QuoteLineItem[];
  selections: QuoteSelection[];
}

/** One of a lead's quotes -- enough to list it, link its PDF and show what was quoted. */
export interface QuoteSummary {
  id: string;
  total: number;
  status: Quote["status"];
  optionLabel: string | null;
  billingMethod: QuoteBilling;
  createdAt: string;
}

export interface SelectionCatalogItem {
  id: string;
  category: string;
  itemName: string;
  defaultHours: number;
  sequenceOrder: number;
}
