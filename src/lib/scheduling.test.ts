import { describe, expect, it } from "vitest";

import {
  countSessionSlots,
  formatExceptionWindow,
  formatSessionSummary,
  formatWeekday,
  lastSessionSlotEnd,
  sessionsOverlap,
  summarizeGeneration,
  validateRecurringRule,
  validateSessionWindow,
} from "@/lib/scheduling";

describe("session slot counting", () => {
  it("counts slots with duration and buffer", () => {
    expect(
      countSessionSlots({
        start: "09:00",
        end: "10:00",
        slotDurationMinutes: 20,
        bufferMinutes: 5,
      }),
    ).toBe(2);
    expect(
      countSessionSlots({
        start: "09:00",
        end: "09:40",
        slotDurationMinutes: 20,
        bufferMinutes: 0,
      }),
    ).toBe(2);
    expect(
      countSessionSlots({
        start: "09:00",
        end: "09:10",
        slotDurationMinutes: 30,
        bufferMinutes: 0,
      }),
    ).toBe(0);
  });

  it("computes the last slot end time", () => {
    expect(
      lastSessionSlotEnd({
        start: "09:00",
        end: "10:00",
        slotDurationMinutes: 20,
        bufferMinutes: 5,
      }),
    ).toBe("09:45");
    expect(
      lastSessionSlotEnd({
        start: "09:00",
        end: "09:10",
        slotDurationMinutes: 30,
        bufferMinutes: 0,
      }),
    ).toBeNull();
  });
});

describe("session window validation", () => {
  it("rejects invalid time ranges and short windows", () => {
    expect(
      validateSessionWindow({
        start: "12:00",
        end: "09:00",
        slotDurationMinutes: 30,
        bufferMinutes: 0,
      }).error,
    ).toBeTruthy();
    expect(
      validateSessionWindow({
        start: "09:00",
        end: "09:20",
        slotDurationMinutes: 30,
        bufferMinutes: 0,
      }).error,
    ).toBeTruthy();
    expect(
      validateSessionWindow({
        start: "09:00",
        end: "12:00",
        slotDurationMinutes: 30,
        bufferMinutes: 0,
      }).error,
    ).toBeNull();
  });

  it("detects overlapping sessions on the same weekday", () => {
    expect(
      sessionsOverlap([
        { start: "09:00", end: "12:00" },
        { start: "11:30", end: "13:00" },
      ]),
    ).toBe(true);
    expect(
      sessionsOverlap([
        { start: "09:00", end: "12:00" },
        { start: "12:00", end: "14:00" },
      ]),
    ).toBe(false);
  });
});

describe("recurring rule validation", () => {
  const base = {
    sessions: [
      { start: "09:00", end: "12:00", slotDurationMinutes: 30, bufferMinutes: 0 },
    ],
    effectiveFrom: "2026-12-01",
  };

  it("accepts a valid rule", () => {
    expect(validateRecurringRule(base)).toBeNull();
  });

  it("requires at least one session", () => {
    expect(validateRecurringRule({ ...base, sessions: [] })).toBeTruthy();
  });

  it("rejects effectiveTo before effectiveFrom", () => {
    expect(
      validateRecurringRule({ ...base, effectiveFrom: "2026-12-10", effectiveTo: "2026-12-01" }),
    ).toBeTruthy();
  });

  it("rejects overlapping sessions", () => {
    expect(
      validateRecurringRule({
        ...base,
        sessions: [
          { start: "09:00", end: "12:00", slotDurationMinutes: 30, bufferMinutes: 0 },
          { start: "11:00", end: "13:00", slotDurationMinutes: 30, bufferMinutes: 0 },
        ],
      }),
    ).toBeTruthy();
  });
});

describe("scheduling formatting helpers", () => {
  it("formats weekday labels", () => {
    expect(formatWeekday(0)).toBe("Sunday");
    expect(formatWeekday(5)).toBe("Friday");
    expect(formatWeekday(9)).toBe("Unknown");
  });

  it("formats exception windows", () => {
    expect(formatExceptionWindow({ type: "full_day", start: null, end: null })).toBe("All day");
    expect(
      formatExceptionWindow({ type: "partial_day", start: "14:00", end: "16:00" }),
    ).toBe("14:00 – 16:00");
    expect(formatExceptionWindow({ type: "custom_hours", start: null, end: null })).toBe("—");
  });

  it("formats session summaries", () => {
    expect(
      formatSessionSummary({
        start: "09:00",
        end: "10:00",
        slotDurationMinutes: 20,
        bufferMinutes: 5,
        mode: "in_person",
      }),
    ).toBe("09:00–10:00 • 20m slots (2) • 5m buffer");
  });

  it("summarizes generation preview counts", () => {
    expect(
      summarizeGeneration({
        from: "2026-12-01",
        to: "2026-12-07",
        totalToCreate: 12,
        totalSkippedExisting: 3,
        totalSkippedException: 2,
        totalSkippedPast: 1,
        days: [],
      }),
    ).toBe("12 slot(s) will be created • 3 already exist • 2 blocked by leave • 1 in the past");
  });
});
