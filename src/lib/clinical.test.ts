import { describe, expect, it } from "vitest";

import {
  formatPrescriptionDosage,
  formatPrescriptionName,
  hasPrescriptionNameError,
  isBlankPrescriptionRow,
  isFollowUpDateAllowed,
  normalizePrescriptionItem,
} from "@/lib/clinical";

describe("prescription row validation", () => {
  it("detects blank rows", () => {
    expect(isBlankPrescriptionRow({ name: "", strength: "", dosage: "" })).toBe(true);
    expect(isBlankPrescriptionRow({ name: "Paracetamol" })).toBe(false);
  });

  it("requires a medicine name when other fields are filled", () => {
    expect(hasPrescriptionNameError({ name: "", dosage: "1 tablet" })).toBe(true);
    expect(hasPrescriptionNameError({ name: "Paracetamol", dosage: "1 tablet" })).toBe(false);
    expect(hasPrescriptionNameError({ name: "", dosage: "" })).toBe(false);
  });
});

describe("prescription formatting", () => {
  it("formats dosage line from available fields", () => {
    expect(
      formatPrescriptionDosage({
        name: "Paracetamol",
        dosage: "1 tablet",
        frequency: "Every 8 hours",
        duration: "5 days",
        route: "Oral",
      }),
    ).toBe("1 tablet • Every 8 hours • 5 days • Oral");
    expect(formatPrescriptionDosage({ name: "Paracetamol" })).toBe("As directed");
  });

  it("formats name with optional strength", () => {
    expect(formatPrescriptionName({ name: "Paracetamol", strength: "500 mg" })).toBe(
      "Paracetamol — 500 mg",
    );
    expect(formatPrescriptionName({ name: "Paracetamol" })).toBe("Paracetamol");
  });
});

describe("follow-up date validation", () => {
  it("rejects dates before the consultation date", () => {
    expect(isFollowUpDateAllowed("2026-12-30", "2026-12-25")).toBe(true);
    expect(isFollowUpDateAllowed("2026-12-25", "2026-12-25")).toBe(true);
    expect(isFollowUpDateAllowed("2026-12-24", "2026-12-25")).toBe(false);
    expect(isFollowUpDateAllowed("", "2026-12-25")).toBe(true);
    expect(isFollowUpDateAllowed("30-12-2026", "2026-12-25")).toBe(false);
  });
});

describe("legacy prescription compatibility", () => {
  it("normalizes legacy name/instructions records", () => {
    expect(normalizePrescriptionItem({ name: "Old Medicine", instructions: "After meals" })).toEqual({
      name: "Old Medicine",
      instructions: "After meals",
    });
  });
});
