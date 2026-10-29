import { describe, expect, it } from "vitest";
import { MAX_QUOTE_OPTIONS, canAddOption, optionName, totalRange } from "./options";

describe("optionName", () => {
  it("uses the label when there is one", () => {
    expect(optionName("Kitchen only", 1, 3)).toBe("Kitchen only");
    expect(optionName("  Whole house  ", 0, 2)).toBe("Whole house");
  });

  it("falls back to Option A/B/C by order once there is more than one quote", () => {
    expect(optionName(null, 0, 2)).toBe("Option A");
    expect(optionName("", 1, 2)).toBe("Option B");
    expect(optionName(undefined, 2, 3)).toBe("Option C");
  });

  it("gives a lone quote no name at all", () => {
    expect(optionName(null, 0, 1)).toBe("");
  });
});

describe("canAddOption", () => {
  it("allows another option until there are three", () => {
    expect(MAX_QUOTE_OPTIONS).toBe(3);
    expect(canAddOption(1)).toBe(true);
    expect(canAddOption(2)).toBe(true);
    expect(canAddOption(3)).toBe(false);
  });

  it("needs a first quote before there is an option to add", () => {
    expect(canAddOption(0)).toBe(false);
  });
});

describe("totalRange", () => {
  it("returns the lowest and highest total", () => {
    expect(totalRange([5000, 1200, 9000])).toEqual({ min: 1200, max: 9000 });
    expect(totalRange([700])).toEqual({ min: 700, max: 700 });
  });

  it("is null with no quotes", () => {
    expect(totalRange([])).toBeNull();
  });
});
