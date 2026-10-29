import { describe, expect, it } from "vitest";
import {
  hourlyRateText,
  isMeetingOnly,
  nonResidentialPaymentTerms,
  quotePaymentTerms,
  quoteTotalLabel,
  residentialPaymentTerms,
  validateQuoteBilling,
} from "./billing";

const cd = { section: "Construction Documents", hours: 10, rate: 200 };
const ffe = { section: "FFE", hours: 5, rate: 200 };
const meeting = { section: "Design Meeting", hours: 2, rate: 200 };
const basic = { section: "Basic Services", hours: 2, rate: 150 };

describe("staged payment terms (unchanged behaviour)", () => {
  it("splits a Construction Documents-only quote into two equal payments", () => {
    const terms = residentialPaymentTerms([cd], 2000);
    expect(terms).toHaveLength(2);
    expect(terms.map((t) => t.amount)).toEqual([1000, 1000]);
  });

  it("uses four payments with two fixed $500 payments once other work is included", () => {
    const terms = residentialPaymentTerms([cd, ffe], 5000);
    expect(terms.map((t) => t.amount)).toEqual([2000, 2000, 500, 500]);
  });

  it("states commercial and furniture terms without amounts", () => {
    expect(nonResidentialPaymentTerms("Commercial").map((t) => t.amount)).toEqual([null, null]);
    expect(nonResidentialPaymentTerms("Furniture")[0].label).toMatch(/billed hourly/i);
  });

  it("gives a plain flat-fee residential quote exactly the staged terms it had before", () => {
    const lineItems = [cd, ffe];
    expect(quotePaymentTerms({ projectType: "Residential", billing: "Fixed Fee", feeCap: null, lineItems, total: 5000 })).toEqual(
      residentialPaymentTerms(lineItems, 5000)
    );
  });
});

describe("meeting-only quotes", () => {
  it("recognises a quote that holds nothing but the design meeting", () => {
    expect(isMeetingOnly([meeting])).toBe(true);
  });

  it("ignores the internal Basic Services lines the client never sees", () => {
    expect(isMeetingOnly([meeting, basic])).toBe(true);
  });

  it("is not meeting-only once any other client-facing work is added", () => {
    expect(isMeetingOnly([meeting, cd])).toBe(false);
    expect(isMeetingOnly([])).toBe(false);
  });

  it("asks for one payment in full at the meeting instead of the staged terms", () => {
    const terms = quotePaymentTerms({ projectType: "Residential", billing: "Fixed Fee", feeCap: null, lineItems: [meeting, basic], total: 400 });
    expect(terms).toEqual([{ label: "Payment in full — due at the In-Person Design Meeting", amount: 400 }]);
  });

  it("still uses the staged terms when the meeting is part of a bigger scope", () => {
    const terms = quotePaymentTerms({ projectType: "Residential", billing: "Fixed Fee", feeCap: null, lineItems: [meeting, cd], total: 3000 });
    expect(terms).toHaveLength(4);
  });
});

describe("hourly billing", () => {
  it("states one rate when every task is priced the same", () => {
    expect(hourlyRateText([cd, ffe])).toBe("$200 per hour");
  });

  it("states the range when tasks are priced differently, ignoring internal lines", () => {
    expect(hourlyRateText([cd, { section: "Construction Administration", hours: 3, rate: 150 }, basic])).toBe(
      "$150–$200 per hour depending on the task"
    );
  });

  it("bills monthly and calls the total an estimate", () => {
    const terms = quotePaymentTerms({ projectType: "Residential", billing: "Hourly", feeCap: null, lineItems: [cd], total: 2000 });
    expect(terms[0].label).toBe("Billed hourly at $200 per hour, invoiced monthly based on hours worked");
    expect(terms.some((t) => /estimate/i.test(t.label))).toBe(true);
    expect(terms.every((t) => t.amount === null)).toBe(true);
    expect(quoteTotalLabel("Hourly")).toBe("Estimated Total");
  });

  it("adds a not-to-exceed line with the cap when the billing is capped", () => {
    const terms = quotePaymentTerms({ projectType: "Residential", billing: "Hourly with Cap", feeCap: 8000, lineItems: [cd], total: 2000 });
    expect(terms[1]).toEqual({ label: "Not to exceed", amount: 8000 });
  });

  it("keeps a flat fee labelled Total", () => {
    expect(quoteTotalLabel("Fixed Fee")).toBe("Total");
  });

  it("ignores the billing choice for non-residential quotes", () => {
    const terms = quotePaymentTerms({ projectType: "Commercial", billing: "Hourly", feeCap: null, lineItems: [cd], total: 1 });
    expect(terms).toEqual(nonResidentialPaymentTerms("Commercial"));
  });
});

describe("validateQuoteBilling", () => {
  it("needs a cap amount for hourly with a cap", () => {
    expect(validateQuoteBilling("Hourly with Cap", "")).toMatch(/not-to-exceed/);
    expect(validateQuoteBilling("Hourly with Cap", "0")).toMatch(/not-to-exceed/);
    expect(validateQuoteBilling("Hourly with Cap", "5000")).toBeNull();
  });

  it("asks for nothing extra on flat fee or plain hourly", () => {
    expect(validateQuoteBilling("Fixed Fee", "")).toBeNull();
    expect(validateQuoteBilling("Hourly", "")).toBeNull();
  });
});
