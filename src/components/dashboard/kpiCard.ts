export const kpiCardClass = (highlight: boolean) =>
  `border-t-2 border-t-brand-accent px-4 py-3 ${
    highlight ? "border border-brand-accent/40 bg-brand-accent/5" : "border border-line bg-surface"
  }`;
