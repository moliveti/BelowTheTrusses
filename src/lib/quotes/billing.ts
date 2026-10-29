import { clientVisibleLineItems } from "./pdfScope";

/** How a residential quote is billed. "Hourly with Cap" is hourly up to a not-to-exceed amount. */
export const QUOTE_BILLING = ["Fixed Fee", "Hourly", "Hourly with Cap"] as const;
export type QuoteBilling = (typeof QUOTE_BILLING)[number];

export const BILLING_LABEL: Record<QuoteBilling, string> = {
  "Fixed Fee": "Flat fee",
  Hourly: "Hourly",
  "Hourly with Cap": "Hourly with a cap",
};

/** The quote section for a consultation on its own, before any design work. */
export const MEETING_SECTION = "Design Meeting";

export interface PaymentTerm {
  label: string;
  // null when the split isn't a fixed rule (Commercial/Furniture amounts
  // are set later, at contract time) -- only Residential's quote-stage
  // formula below is precise enough to state a figure now.
  amount: number | null;
}

interface TermLine {
  section: string;
  hours: number;
  rate?: number;
}

const fmtRate = (n: number) => `$${Number.isInteger(n) ? n : n.toFixed(2)}`;

// Residential: if the quote is Construction Documents scope only (no other
// section has hours), it's a 2-payment split -- 50% at signing, 50% when
// documents are sent to the client. Otherwise it's the standard 4-payment
// structure: the 3rd and 4th payments are a fixed $500 each, and whatever
// remains of the total is split evenly across the 1st and 2nd.
export function residentialPaymentTerms(lineItems: TermLine[], total: number): PaymentTerm[] {
  const hasNonCdWork = lineItems.some((li) => li.section !== "Construction Documents" && li.hours > 0);
  if (!hasNonCdWork) {
    const half = total / 2;
    return [
      { label: "1st Payment — due upon Signed Contract", amount: half },
      { label: "2nd Payment — due when Documents are Sent to Client", amount: half },
    ];
  }
  const fixedPayment = 500;
  const remainder = Math.max(0, total - fixedPayment * 2);
  const split = remainder / 2;
  return [
    { label: "1st Payment — due upon Signed Contract", amount: split },
    { label: "2nd Payment — due when Construction Documents are sent to the GC for bidding", amount: split },
    { label: "3rd Payment — due at the Electrical/Plumbing Rough-In Walkthrough", amount: fixedPayment },
    { label: "4th and Final Payment — due after the Final Punch Walkthrough", amount: fixedPayment },
  ];
}

export function nonResidentialPaymentTerms(projectType: string): PaymentTerm[] {
  if (projectType === "Commercial") {
    return [
      { label: "Initial Payment — due upon Signed Contract", amount: null },
      { label: "Final Payment — due upon Substantial Completion of the Project", amount: null },
    ];
  }
  return [{ label: "Billed hourly at the Project Management rate, invoiced monthly based on hours worked", amount: null }];
}

/** A quote for the In-Person Design Meeting alone: everything the client sees is in that section. */
export function isMeetingOnly(lineItems: TermLine[]): boolean {
  const visible = clientVisibleLineItems(lineItems).filter((li) => li.hours > 0);
  return visible.length > 0 && visible.every((li) => li.section === MEETING_SECTION);
}

/** "$200 per hour", or a range when the tasks on the quote are priced differently. */
export function hourlyRateText(lineItems: TermLine[]): string {
  const visible = clientVisibleLineItems(lineItems).filter((li) => li.hours > 0 && li.rate !== undefined);
  const rates = (visible.length > 0 ? visible : lineItems.filter((li) => li.rate !== undefined)).map((li) => li.rate as number);
  if (rates.length === 0) return "the agreed hourly rate";
  const min = Math.min(...rates);
  const max = Math.max(...rates);
  return min === max ? `${fmtRate(min)} per hour` : `${fmtRate(min)}–${fmtRate(max)} per hour depending on the task`;
}

/**
 * The payment terms printed on a quote. A hourly or capped residential quote
 * is billed monthly instead of in stages; a flat-fee quote for the design
 * meeting alone is one payment due at the meeting; everything else keeps its
 * existing staged terms.
 */
export function quotePaymentTerms(opts: {
  projectType: string;
  billing: QuoteBilling;
  feeCap: number | null;
  lineItems: TermLine[];
  total: number;
}): PaymentTerm[] {
  const { projectType, billing, feeCap, lineItems, total } = opts;
  if (projectType !== "Residential") return nonResidentialPaymentTerms(projectType);

  if (billing !== "Fixed Fee") {
    const terms: PaymentTerm[] = [
      { label: `Billed hourly at ${hourlyRateText(lineItems)}, invoiced monthly based on hours worked`, amount: null },
    ];
    if (billing === "Hourly with Cap" && feeCap) terms.push({ label: "Not to exceed", amount: feeCap });
    terms.push({
      label: "The total below is an estimate based on the scope above; the final fee is based on the hours worked",
      amount: null,
    });
    return terms;
  }

  if (isMeetingOnly(lineItems)) {
    return [{ label: "Payment in full — due at the In-Person Design Meeting", amount: total }];
  }
  return residentialPaymentTerms(lineItems, total);
}

/** Hourly quotes only estimate their total. */
export function quoteTotalLabel(billing: QuoteBilling): string {
  return billing === "Fixed Fee" ? "Total" : "Estimated Total";
}

/** What's wrong with the billing choice, or null when it can be saved. */
export function validateQuoteBilling(billing: QuoteBilling, feeCapInput: string): string | null {
  if (billing === "Hourly with Cap" && !(Number(feeCapInput) > 0)) return "Enter the not-to-exceed amount for the cap.";
  return null;
}
