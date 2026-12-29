import { describe, expect, it, vi } from "vitest";
import {
  formatCalendarDate,
  formatCalendarMonthYear,
  formatMonthYear,
  fromZonedDateTimeInputValue,
  toZonedDateTimeInputValue,
} from "./datetime";

describe("Site-local date and time inputs", () => {
  it("round trips an instant through the Site time zone", () => {
    const local = toZonedDateTimeInputValue(
      "2027-04-05T14:00:00Z",
      "Africa/Lagos",
    );
    expect(local).toBe("2027-04-05T15:00");
    expect(
      fromZonedDateTimeInputValue(local, "Africa/Lagos").toISOString(),
    ).toBe("2027-04-05T14:00:00.000Z");
  });

  it("rejects nonexistent and ambiguous daylight-saving times", () => {
    expect(() =>
      fromZonedDateTimeInputValue("2026-03-08T02:30", "America/New_York"),
    ).toThrow("does not exist");
    expect(() =>
      fromZonedDateTimeInputValue("2026-11-01T01:30", "America/New_York"),
    ).toThrow("occurs twice");
  });

  it("rejects invalid calendar values", () => {
    expect(() =>
      fromZonedDateTimeInputValue("2027-02-30T10:00", "Africa/Lagos"),
    ).toThrow("valid date");
  });
});

describe("Calendar billing dates", () => {
  it("keeps the billing month and due date aligned west of UTC", () => {
    vi.stubEnv("TZ", "America/Los_Angeles");
    try {
      const dueDate = "2026-12-01";
      const expected = new Date(2026, 11, 1);

      // The same instant, unlike the due date, belongs to November locally.
      const instant = "2026-12-01T00:00:00Z";
      expect(new Date(instant).getMonth()).toBe(10);
      expect(formatCalendarMonthYear(instant)).toBe(formatMonthYear(instant));

      expect(formatCalendarMonthYear(dueDate)).toBe(
        expected.toLocaleDateString(undefined, {
          month: "long",
          year: "numeric",
        }),
      );
      expect(formatCalendarDate(dueDate)).toBe(
        expected.toLocaleDateString(undefined, {
          day: "numeric",
          month: "short",
          year: "numeric",
        }),
      );
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("rejects an impossible calendar date in both formats", () => {
    expect(formatCalendarMonthYear("2026-02-30")).toBe("—");
    expect(formatCalendarDate("2026-02-30")).toBe("—");
  });
});
