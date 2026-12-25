import { describe, expect, it } from "vitest";

import {
  addDays,
  addMonths,
  buildMonthGrid,
  computeDoctorAppointmentStats,
  dhakaToday,
  endOfMonth,
  formatDuration,
  getSlotStateLabel,
  minutesToTime,
  nextDoctorStatus,
  startOfMonth,
  startOfWeek,
  summarizeDoctorPatients,
  timeToMinutes,
} from "@/lib/doctor";

describe("doctor date helpers", () => {
  it("adds and subtracts days across month boundaries", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("computes Monday-based week start", () => {
    // 2026-12-23 is a Wednesday.
    expect(startOfWeek("2026-12-23")).toBe("2026-12-21");
    // Sunday belongs to the week starting the previous Monday.
    expect(startOfWeek("2026-12-27")).toBe("2026-12-21");
  });

  it("computes month boundaries and navigation", () => {
    expect(startOfMonth("2026-12-23")).toBe("2026-12-01");
    expect(endOfMonth("2026-12-23")).toBe("2026-12-31");
    expect(endOfMonth("2028-02-10")).toBe("2028-02-29");
    expect(addMonths("2026-12-23", 1)).toBe("2027-01-01");
    expect(addMonths("2026-01-15", -1)).toBe("2025-12-01");
  });

  it("builds a 42-day month grid starting on Monday", () => {
    const grid = buildMonthGrid("2026-12-23");
    expect(grid).toHaveLength(42);
    expect(grid[0]).toBe("2026-11-30");
    expect(grid[41]).toBe("2027-01-10");
  });

  it("returns a Dhaka local date in YYYY-MM-DD format", () => {
    expect(dhakaToday()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe("doctor slot helpers", () => {
  it("converts between HH:mm and minutes", () => {
    expect(timeToMinutes("18:30")).toBe(1110);
    expect(minutesToTime(1110)).toBe("18:30");
    expect(minutesToTime(0)).toBe("00:00");
  });

  it("formats slot duration", () => {
    expect(formatDuration("18:00", "18:30")).toBe("30 min");
    expect(formatDuration("18:00", "19:00")).toBe("1h");
    expect(formatDuration("18:00", "19:30")).toBe("1h 30m");
    expect(formatDuration("18:30", "18:00")).toBe("—");
  });

  it("labels slot states", () => {
    expect(getSlotStateLabel("available")).toBe("Available");
    expect(getSlotStateLabel("held")).toBe("Held");
    expect(getSlotStateLabel("booked")).toBe("Booked");
  });
});

describe("nextDoctorStatus", () => {
  it("allows only Confirmed → In-Progress → Completed", () => {
    expect(nextDoctorStatus("confirmed")).toEqual({
      status: "in_progress",
      label: "Start Consultation",
    });
    expect(nextDoctorStatus("in_progress")).toEqual({
      status: "completed",
      label: "Mark as Completed",
    });
    expect(nextDoctorStatus("pending")).toBeNull();
    expect(nextDoctorStatus("completed")).toBeNull();
    expect(nextDoctorStatus("cancelled")).toBeNull();
  });
});

describe("summarizeDoctorPatients", () => {
  const base = {
    patientId: "p1",
    clinic: "United Hospital",
  };

  it("groups appointments per patient and keeps the latest visit", () => {
    const result = summarizeDoctorPatients([
      { ...base, id: "a1", localDate: "2026-12-01", bookingReference: "APT-1", status: "completed" },
      { ...base, id: "a2", localDate: "2026-12-20", bookingReference: "APT-2", status: "completed" },
      { ...base, patientId: "p2", id: "a3", localDate: "2026-12-10", bookingReference: "APT-3", status: "confirmed" },
    ]);
    expect(result).toHaveLength(2);
    expect(result[0].patientId).toBe("p1");
    expect(result[0].visitCount).toBe(2);
    expect(result[0].lastVisitDate).toBe("2026-12-20");
    expect(result[0].lastReference).toBe("APT-2");
    expect(result[0].activeAppointmentId).toBeNull();
    expect(result[1].activeAppointmentId).toBe("a3");
    expect(result[1].activeAppointmentStatus).toBe("confirmed");
  });

  it("returns an empty list for no appointments", () => {
    expect(summarizeDoctorPatients([])).toEqual([]);
  });
});

describe("computeDoctorAppointmentStats", () => {
  it("computes status, mode, facility and patient counts", () => {
    const stats = computeDoctorAppointmentStats([
      { patientId: "p1", status: "completed", mode: "online", clinic: "United" },
      { patientId: "p1", status: "completed", mode: "in_person", clinic: "United" },
      { patientId: "p2", status: "cancelled", mode: "in_person", clinic: "Popular" },
      { patientId: "p3", status: "confirmed", mode: "online", clinic: "Popular" },
    ]);
    expect(stats.total).toBe(4);
    expect(stats.completed).toBe(2);
    expect(stats.cancelled).toBe(1);
    expect(stats.uniquePatients).toBe(3);
    expect(stats.byStatus).toEqual({ completed: 2, cancelled: 1, confirmed: 1 });
    expect(stats.byMode).toEqual({ online: 2, in_person: 2 });
    expect(stats.byFacility[0]).toEqual({ facility: "United", count: 2, percent: 50 });
    expect(stats.byFacility[1]).toEqual({ facility: "Popular", count: 2, percent: 50 });
  });

  it("handles an empty appointment list", () => {
    const stats = computeDoctorAppointmentStats([]);
    expect(stats.total).toBe(0);
    expect(stats.byFacility).toEqual([]);
    expect(stats.uniquePatients).toBe(0);
  });
});
