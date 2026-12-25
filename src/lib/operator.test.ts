import { describe, expect, it } from "vitest";

import type { PublicDoctor } from "@/lib/api/types";
import {
  buildOperatorAnalyticsCsv,
  collectAllPages,
  computeOperatorAppointmentBreakdown,
  countDoctorsByDepartment,
  mergeAffiliatedDoctors,
  summarizeSlotSchedule,
} from "@/lib/operator";

function makeDoctor(overrides: Partial<PublicDoctor> & { id: string; name: string }): PublicDoctor {
  return {
    userId: `u-${overrides.id}`,
    specialty: "Cardiology",
    clinic: "United Hospital",
    city: "Dhaka",
    qualifications: "MBBS",
    consultationFee: 1500,
    averageRating: null,
    reviewCount: 0,
    verifiedBadge: true,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

describe("mergeAffiliatedDoctors", () => {
  it("dedupes doctors across facilities and keeps all affiliations", () => {
    const result = mergeAffiliatedDoctors([
      {
        facilityId: "f1",
        facilityName: "United",
        doctors: [makeDoctor({ id: "d1", name: "Dr. A" }), makeDoctor({ id: "d2", name: "Dr. B" })],
      },
      {
        facilityId: "f2",
        facilityName: "Popular",
        doctors: [makeDoctor({ id: "d1", name: "Dr. A" })],
      },
    ]);
    expect(result).toHaveLength(2);
    const drA = result.find((item) => item.doctor.id === "d1");
    expect(drA?.facilities).toEqual([
      { id: "f1", name: "United" },
      { id: "f2", name: "Popular" },
    ]);
  });

  it("returns an empty list when no facilities have doctors", () => {
    expect(mergeAffiliatedDoctors([])).toEqual([]);
  });
});

describe("summarizeSlotSchedule", () => {
  it("summarizes weekdays and time range from real slots", () => {
    const summary = summarizeSlotSchedule([
      { localDate: "2026-12-21", start: "17:00", end: "17:30" },
      { localDate: "2026-12-23", start: "18:00", end: "19:00" },
    ]);
    expect(summary).toBe("Mon, Wed • 05:00 PM – 07:00 PM");
  });

  it("returns a no-slots label for an empty list", () => {
    expect(summarizeSlotSchedule([])).toBe("No published slots");
  });
});

describe("countDoctorsByDepartment", () => {
  it("counts doctors matching each department specialty", () => {
    const counts = countDoctorsByDepartment(
      [
        { id: "dep1", specialty: "Cardiology" },
        { id: "dep2", specialty: "Neurology" },
      ],
      [
        makeDoctor({ id: "d1", name: "Dr. A", specialty: "Cardiology" }),
        makeDoctor({ id: "d2", name: "Dr. B", specialty: "Cardiology & Medicine" }),
        makeDoctor({ id: "d3", name: "Dr. C", specialty: "Neurology" }),
      ],
    );
    expect(counts).toEqual([
      { id: "dep1", specialty: "Cardiology", doctorCount: 2 },
      { id: "dep2", specialty: "Neurology", doctorCount: 1 },
    ]);
  });

  it("returns zero counts when there are no doctors", () => {
    const counts = countDoctorsByDepartment([{ id: "dep1", specialty: "Cardiology" }], []);
    expect(counts[0].doctorCount).toBe(0);
  });
});

describe("computeOperatorAppointmentBreakdown", () => {
  const rows = [
    { status: "completed", mode: "in_person", doctorId: "d1", doctorName: "Dr. A", paymentStatus: "paid" },
    { status: "completed", mode: "online", doctorId: "d1", doctorName: "Dr. A", paymentStatus: "paid" },
    { status: "cancelled", mode: "online", doctorId: "d2", doctorName: "Dr. B", paymentStatus: null },
    { status: "pending", mode: "in_person", doctorId: "d2", doctorName: "Dr. B", paymentStatus: "pending" },
  ];

  it("computes status, mode, payment and doctor distributions", () => {
    const result = computeOperatorAppointmentBreakdown(rows);
    expect(result.total).toBe(4);
    expect(result.completed).toBe(2);
    expect(result.cancelled).toBe(1);
    expect(result.completionRate).toBe(50);
    expect(result.byStatus).toEqual({ completed: 2, cancelled: 1, pending: 1 });
    expect(result.byMode).toEqual({ in_person: 2, online: 2 });
    expect(result.byPaymentStatus).toEqual({ paid: 2, no_record: 1, pending: 1 });
    expect(result.byDoctor).toEqual([
      { doctorId: "d1", doctorName: "Dr. A", total: 2, completed: 2, cancelled: 0 },
      { doctorId: "d2", doctorName: "Dr. B", total: 2, completed: 0, cancelled: 1 },
    ]);
  });

  it("returns zeroed metrics for an empty list", () => {
    const result = computeOperatorAppointmentBreakdown([]);
    expect(result.total).toBe(0);
    expect(result.completionRate).toBe(0);
    expect(result.byDoctor).toEqual([]);
  });
});

describe("collectAllPages", () => {
  it("collects every page until total is reached", async () => {
    const pages = [
      { data: [1, 2], total: 5, limit: 2 },
      { data: [3, 4], total: 5, limit: 2 },
      { data: [5], total: 5, limit: 2 },
    ];
    const result = await collectAllPages(async (page) => pages[page - 1]);
    expect(result.items).toEqual([1, 2, 3, 4, 5]);
    expect(result.truncated).toBe(false);
  });

  it("flags truncation when maxPages is exceeded", async () => {
    const result = await collectAllPages(
      async () => ({ data: [1, 2], total: 100, limit: 2 }),
      2,
    );
    expect(result.items).toEqual([1, 2, 1, 2]);
    expect(result.truncated).toBe(true);
  });

  it("stops on an empty page", async () => {
    const result = await collectAllPages(async () => ({ data: [], total: 0, limit: 10 }));
    expect(result.items).toEqual([]);
    expect(result.truncated).toBe(false);
  });
});

describe("buildOperatorAnalyticsCsv", () => {
  it("builds a header plus one line per month", () => {
    const csv = buildOperatorAnalyticsCsv([
      { month: "2026-11", total: 10, pending: 1, confirmed: 2, inProgress: 1, completed: 5, cancelled: 1 },
    ]);
    const lines = csv.split("\n");
    expect(lines[0]).toBe("Month,Total,Pending,Confirmed,InProgress,Completed,Cancelled");
    expect(lines[1]).toBe("2026-11,10,1,2,1,5,1");
  });

  it("returns only the header for no rows", () => {
    expect(buildOperatorAnalyticsCsv([])).toBe(
      "Month,Total,Pending,Confirmed,InProgress,Completed,Cancelled",
    );
  });
});
