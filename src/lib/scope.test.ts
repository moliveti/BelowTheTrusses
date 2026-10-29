import { describe, expect, it } from "vitest";
import { QUOTE_TASK_CATALOG } from "./scope";

describe("QUOTE_TASK_CATALOG", () => {
  it("opens Construction Documents with Field Verification, Field Input, then Floor Plan Options", () => {
    const names = QUOTE_TASK_CATALOG.filter((t) => t.section === "Construction Documents").map((t) => t.taskName);
    expect(names.slice(0, 3)).toEqual(["Field Verification", "Field Input", "Floor Plan Options"]);
  });

  it("offers the In-Person Design Meeting first, in its own section, at $200/hr", () => {
    expect(QUOTE_TASK_CATALOG[0]).toEqual({ section: "Design Meeting", taskName: "In-Person Design Meeting", rate: 200 });
  });

  it("starts every hourly task at $200/hr, internal Basic Services included (each is editable per quote)", () => {
    expect(QUOTE_TASK_CATALOG.every((t) => t.rate === 200)).toBe(true);
  });

  it("lists each task once per section", () => {
    const keys = QUOTE_TASK_CATALOG.map((t) => `${t.section}::${t.taskName}`);
    expect(new Set(keys).size).toBe(keys.length);
  });
});
