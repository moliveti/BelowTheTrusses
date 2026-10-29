import type { Lead, LeadStatus } from "@/lib/leads/types";
import type { QuoteSummary } from "./types";

/** Leads that are neither signed nor closed out, so whatever was quoted to them is still in play. */
export const OPEN_LEAD_STATUSES: LeadStatus[] = ["New Prospect", "Quote Sent", "Contract Submitted"];

export interface PendingQuoteGroup {
  count: number;
  total: number;
}

export interface PendingQuotes extends PendingQuoteGroup {
  /** Quote is out and the client hasn't said yes. */
  awaitingDecision: PendingQuoteGroup;
  /** Client said yes and the contract is out for signature. */
  contractOut: PendingQuoteGroup;
}

/**
 * Quoted work that hasn't been signed or lost yet: one entry per lead that has
 * a quote and is still open. The quote total includes the internal Basic
 * Services line, same as the quote itself. A lead quoted several ways can only
 * become one job, so it counts once, at its highest option.
 */
export function summarizePendingQuotes(
  leads: Pick<Lead, "id" | "status">[],
  quotesByLeadId: Record<string, Pick<QuoteSummary, "total">[]>
): PendingQuotes {
  const awaitingDecision = { count: 0, total: 0 };
  const contractOut = { count: 0, total: 0 };

  for (const lead of leads) {
    const quotes = quotesByLeadId[lead.id];
    if (!quotes || quotes.length === 0 || !OPEN_LEAD_STATUSES.includes(lead.status)) continue;
    const group = lead.status === "Contract Submitted" ? contractOut : awaitingDecision;
    group.count += 1;
    group.total += Math.max(...quotes.map((q) => q.total));
  }

  return {
    count: awaitingDecision.count + contractOut.count,
    total: awaitingDecision.total + contractOut.total,
    awaitingDecision,
    contractOut,
  };
}
