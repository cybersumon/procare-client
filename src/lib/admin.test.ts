import { describe, expect, it } from "vitest";

import {
  buildChangeDiffRows,
  canToggleAccountStatus,
  countDoctorsBySpecialty,
  facilityTypeLabel,
  formatChangeFieldLabel,
  nextAccountStatus,
  parseKeywordList,
  resolveAccountStatus,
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
