import { describe, expect, it } from "vitest";

import { canAccessRole, getNavForRole, getSafeRedirectPath, ROLE_LABELS } from "@/lib/auth/roles";

describe("role-based navigation", () => {
  it("returns only items allowed for the role", () => {
    const operatorNav = getNavForRole("operator");
    expect(operatorNav.some((item) => item.href === "/dashboard/operator/facilities")).toBe(true);
    expect(operatorNav.some((item) => item.href === "/dashboard/admin/facilities")).toBe(false);

    const adminNav = getNavForRole("admin");
    expect(adminNav.some((item) => item.href === "/dashboard/admin/facilities")).toBe(true);

    const patientNav = getNavForRole("user");
    expect(patientNav.some((item) => item.href === "/dashboard/appointments")).toBe(true);
    expect(patientNav.some((item) => item.href === "/dashboard/admin/facilities")).toBe(false);
  });

  it("returns empty navigation for missing role", () => {
    expect(getNavForRole(null)).toEqual([]);
  });

  it("checks role access", () => {
    expect(canAccessRole("admin", ["admin"])).toBe(true);
    expect(canAccessRole("user", ["admin"])).toBe(false);
    expect(canAccessRole(undefined, ["admin"])).toBe(false);
  });

  it("uses actual backend role labels", () => {
    expect(ROLE_LABELS).toEqual({
      user: "Patient",
      doctor: "Doctor",
      operator: "Operator",
      admin: "Admin",
    });
  });
});

describe("getSafeRedirectPath", () => {
  it("allows internal paths", () => {
    expect(getSafeRedirectPath("/dashboard/operator/facilities")).toBe(
      "/dashboard/operator/facilities",
    );
  });

  it("blocks external and protocol-relative redirects", () => {
    expect(getSafeRedirectPath("https://evil.example")).toBe("/dashboard");
    expect(getSafeRedirectPath("//evil.example")).toBe("/dashboard");
    expect(getSafeRedirectPath("/\\evil")).toBe("/dashboard");
    expect(getSafeRedirectPath(null)).toBe("/dashboard");
  });
});
