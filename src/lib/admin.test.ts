import { describe, expect, it } from "vitest";

import {
  addHomepageSelection,
  adminAppointmentStatusLabel,
  buildChangeDiffRows,
  canToggleAccountStatus,
  consultationModeLabel,
  countDoctorsBySpecialty,
  facilityTypeLabel,
  formatChangeFieldLabel,
  HOMEPAGE_LIMITS,
  isHomepageConfigDirty,
  isVerifiedPayment,
  moveHomepageSelection,
  nextAccountStatus,
  parseKeywordList,
  paymentStatusLabel,
  removeHomepageSelection,
  resolveAccountStatus,
  supportTicketStatusLabel,
  supportTicketTone,
  verificationLabel,
  verificationTone,
} from "@/lib/admin";

describe("resolveAccountStatus", () => {
  it("treats missing accountStatus as active", () => {
    expect(resolveAccountStatus({})).toBe("active");
  });

  it("returns suspended when accountStatus is suspended", () => {
    expect(resolveAccountStatus({ accountStatus: "suspended" })).toBe("suspended");
  });
});

describe("nextAccountStatus", () => {
  it("toggles active to suspended and back", () => {
    expect(nextAccountStatus({ accountStatus: "active" })).toBe("suspended");
    expect(nextAccountStatus({ accountStatus: "suspended" })).toBe("active");
    expect(nextAccountStatus({})).toBe("suspended");
  });
});

describe("canToggleAccountStatus", () => {
  it("blocks self-suspension", () => {
    expect(canToggleAccountStatus("a1", { id: "a1", role: "user" })).toBe(false);
  });

  it("blocks admin accounts", () => {
    expect(canToggleAccountStatus("a1", { id: "a2", role: "admin" })).toBe(false);
  });

  it("allows other non-admin accounts", () => {
    expect(canToggleAccountStatus("a1", { id: "u1", role: "user" })).toBe(true);
    expect(canToggleAccountStatus("a1", { id: "d1", role: "doctor" })).toBe(true);
    expect(canToggleAccountStatus("a1", { id: "o1", role: "operator" })).toBe(true);
  });

  it("returns false without an actor id", () => {
    expect(canToggleAccountStatus(undefined, { id: "u1", role: "user" })).toBe(false);
  });
});

describe("verification helpers", () => {
  it("maps verification status to label and tone", () => {
    expect(verificationLabel("approved")).toBe("Verified");
    expect(verificationLabel("rejected")).toBe("Rejected");
    expect(verificationLabel("pending")).toBe("Pending");
    expect(verificationTone("approved")).toBe("success");
    expect(verificationTone("rejected")).toBe("danger");
    expect(verificationTone("pending")).toBe("muted");
  });
});

describe("facilityTypeLabel", () => {
  it("returns readable labels", () => {
    expect(facilityTypeLabel("hospital")).toBe("Hospital");
    expect(facilityTypeLabel("clinic")).toBe("Clinic");
    expect(facilityTypeLabel("diagnostic_center")).toBe("Diagnostic Center");
    expect(facilityTypeLabel("other")).toBe("other");
  });
});

describe("change request diff helpers", () => {
  it("formats known and unknown field labels", () => {
    expect(formatChangeFieldLabel("phone")).toBe("Phone");
    expect(formatChangeFieldLabel("customField")).toBe("CustomField");
  });

  it("builds diff rows with fallbacks for missing values", () => {
    const rows = buildChangeDiffRows(
      { phone: "+880 2-8836000", city: "Dhaka" },
      { phone: null, city: "Chattogram" },
    );
    expect(rows).toEqual([
      { key: "phone", label: "Phone", original: "—", proposed: "+880 2-8836000" },
      { key: "city", label: "City", original: "Chattogram", proposed: "Dhaka" },
    ]);
  });

  it("returns an empty list for no proposed changes", () => {
    expect(buildChangeDiffRows({}, {})).toEqual([]);
  });
});

describe("countDoctorsBySpecialty", () => {
  it("counts doctors matching each department specialty", () => {
    const counts = countDoctorsBySpecialty(
      [
        { id: "d1", specialty: "Cardiology" },
        { id: "d2", specialty: "Neurology" },
      ],
      [
        { specialty: "Cardiology" },
        { specialty: "Cardiology & Medicine" },
        { specialty: "Neurology" },
      ],
    );
    expect(counts).toEqual([
      { id: "d1", specialty: "Cardiology", doctorCount: 2 },
      { id: "d2", specialty: "Neurology", doctorCount: 1 },
    ]);
  });
});

describe("parseKeywordList", () => {
  it("splits, trims and drops empty entries", () => {
    expect(parseKeywordList(" heart , cardiac ,, ")).toEqual(["heart", "cardiac"]);
    expect(parseKeywordList("")).toEqual([]);
  });
});

describe("isVerifiedPayment", () => {
  const base = {
    paymentStatus: "paid",
    currency: "BDT",
    reconciliationRequired: false,
    validatedAt: "2026-12-24T10:31:43.000Z",
    amount: 1500,
  };

  it("accepts a fully validated paid BDT transaction", () => {
    expect(isVerifiedPayment(base)).toBe(true);
  });

  it("rejects unpaid, non-BDT, unvalidated and reconciliation-flagged rows", () => {
    expect(isVerifiedPayment({ ...base, paymentStatus: "initiated" })).toBe(false);
    expect(isVerifiedPayment({ ...base, currency: "USD" })).toBe(false);
    expect(isVerifiedPayment({ ...base, validatedAt: null })).toBe(false);
    expect(isVerifiedPayment({ ...base, reconciliationRequired: true })).toBe(false);
    expect(isVerifiedPayment({ ...base, amount: 0 })).toBe(false);
  });
});

describe("paymentStatusLabel", () => {
  it("maps backend payment statuses to admin labels", () => {
    expect(paymentStatusLabel("paid")).toBe("Verified");
    expect(paymentStatusLabel("initiated")).toBe("Pending");
    expect(paymentStatusLabel("failed")).toBe("Failed");
    expect(paymentStatusLabel("review")).toBe("Needs Review");
    expect(paymentStatusLabel(null)).toBe("No record");
  });
});

describe("support ticket helpers", () => {
  it("maps statuses to labels and tones", () => {
    expect(supportTicketStatusLabel("open")).toBe("Open");
    expect(supportTicketStatusLabel("in_progress")).toBe("In Progress");
    expect(supportTicketStatusLabel("resolved")).toBe("Resolved");
    expect(supportTicketStatusLabel("closed")).toBe("Closed");
    expect(supportTicketTone("resolved")).toBe("success");
    expect(supportTicketTone("closed")).toBe("muted");
  });
});

describe("appointment label helpers", () => {
  it("maps appointment statuses and consultation modes", () => {
    expect(adminAppointmentStatusLabel("in_progress")).toBe("In Progress");
    expect(adminAppointmentStatusLabel("cancelled")).toBe("Cancelled");
    expect(consultationModeLabel("online")).toBe("Online Video");
    expect(consultationModeLabel("in_person")).toBe("In-person Visit");
  });
});

describe("homepage configuration helpers", () => {
  it("matches backend limits", () => {
    expect(HOMEPAGE_LIMITS).toEqual({
      heroDoctors: 5,
      featuredSpecialists: 6,
      featuredFacilities: 6,
    });
  });

  it("adds selections while preventing duplicates and overflow", () => {
    expect(addHomepageSelection([], "a", 2)).toEqual({ next: ["a"], error: null });
    expect(addHomepageSelection(["a"], "a", 2).error).toBe("This item is already selected.");
    expect(addHomepageSelection(["a", "b"], "c", 2).error).toBe(
      "At most 2 selections are allowed.",
    );
    expect(addHomepageSelection([], "", 2).error).toBe("Select an item first.");
  });

  it("removes and reorders selections", () => {
    expect(removeHomepageSelection(["a", "b", "c"], "b")).toEqual(["a", "c"]);
    expect(moveHomepageSelection(["a", "b", "c"], "b", "up")).toEqual(["b", "a", "c"]);
    expect(moveHomepageSelection(["a", "b", "c"], "b", "down")).toEqual(["a", "c", "b"]);
    expect(moveHomepageSelection(["a", "b"], "a", "up")).toEqual(["a", "b"]);
    expect(moveHomepageSelection(["a", "b"], "b", "down")).toEqual(["a", "b"]);
    expect(moveHomepageSelection(["a"], "missing", "up")).toEqual(["a"]);
  });

  it("detects dirty configuration including order changes", () => {
    const saved = { heroDoctorIds: ["a", "b"], featuredSpecialistIds: [], featuredFacilityIds: [] };
    expect(isHomepageConfigDirty(saved, { ...saved })).toBe(false);
    expect(
      isHomepageConfigDirty(saved, { ...saved, heroDoctorIds: ["b", "a"] }),
    ).toBe(true);
    expect(
      isHomepageConfigDirty(saved, { ...saved, featuredFacilityIds: ["f1"] }),
    ).toBe(true);
  });
});
