import { formatMonth, formatRange, formatDuration } from "../utils/dates";

describe("formatMonth", () => {
  it('turns "YYYY-MM" into "Mon YYYY"', () => {
    expect(formatMonth("2026-07")).toBe("Jul 2026");
  });

  it("handles the first and last month (boundaries)", () => {
    expect(formatMonth("2025-01")).toBe("Jan 2025");
    expect(formatMonth("2025-12")).toBe("Dec 2025");
  });

  it.each([null, undefined, ""])("returns null for an empty value (%p)", (value) => {
    expect(formatMonth(value)).toBeNull();
  });
});

describe("formatRange", () => {
  it("joins start and end months", () => {
    expect(formatRange("2024-02", "2025-06")).toBe("Feb 2024 - Jun 2025");
  });

  it('shows "Present" when there is no end date', () => {
    expect(formatRange("2024-02", null)).toBe("Feb 2024 - Present");
  });

  it("returns null when there is no start date", () => {
    expect(formatRange(null, "2025-06")).toBeNull();
  });
});
