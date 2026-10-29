/** A lead can be quoted up to three ways, one quote per scope. */
export const MAX_QUOTE_OPTIONS = 3;

/**
 * What an option is called: its own label, else "Option A/B/C" by creation
 * order once the lead has more than one. A lone quote needs no name.
 */
export function optionName(label: string | null | undefined, index: number, count: number): string {
  const trimmed = label?.trim();
  if (trimmed) return trimmed;
  return count > 1 ? `Option ${String.fromCharCode(65 + index)}` : "";
}

export function canAddOption(count: number): boolean {
  return count >= 1 && count < MAX_QUOTE_OPTIONS;
}

export function totalRange(totals: number[]): { min: number; max: number } | null {
  if (totals.length === 0) return null;
  return { min: Math.min(...totals), max: Math.max(...totals) };
}
