import { describe, expect, it } from "vitest";

import {
  canAccessRole,
  getNavForRole,
  getRoleDashboardPath,
  getSafeRedirectPath,
  resolvePostLoginPath,
  ROLE_DASHBOARD_PATHS,
  ROLE_LABELS,
} from "@/lib/auth/roles";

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

describe("role dashboard routing", () => {
  it("maps each backend role to its dashboard home", () => {
    expect(ROLE_DASHBOARD_PATHS).toEqual({
      admin: "/dashboard/admin",
      doctor: "/dashboard/doctor",
      operator: "/dashboard/operator",
      user: "/dashboard",
    });
    expect(getRoleDashboardPath("admin")).toBe("/dashboard/admin");
    expect(getRoleDashboardPath("doctor")).toBe("/dashboard/doctor");
    expect(getRoleDashboardPath("operator")).toBe("/dashboard/operator");
    expect(getRoleDashboardPath("user")).toBe("/dashboard");
    expect(getRoleDashboardPath(null)).toBe("/dashboard");
  });

  it("preserves safe return URLs and falls back to the role dashboard", () => {
    expect(resolvePostLoginPath(null, "admin")).toBe("/dashboard/admin");
    expect(resolvePostLoginPath(null, "doctor")).toBe("/dashboard/doctor");
    expect(resolvePostLoginPath(null, "operator")).toBe("/dashboard/operator");
    expect(resolvePostLoginPath(null, "user")).toBe("/dashboard");
    expect(resolvePostLoginPath("/dashboard/operator/facilities", "operator")).toBe(
      "/dashboard/operator/facilities",
    );
    expect(resolvePostLoginPath("https://evil.example", "admin")).toBe("/dashboard/admin");
    expect(resolvePostLoginPath("//evil.example", "doctor")).toBe("/dashboard/doctor");
  });
});
