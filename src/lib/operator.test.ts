import { describe, expect, it } from "vitest";

import type { PublicDoctor } from "@/lib/api/types";
import {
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
