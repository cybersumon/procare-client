import { describe, expect, it } from "vitest";

import { normalizeSessionUser } from "@/lib/auth/session";

const base = {
  id: "u1",
  name: "Demo Patient",
  email: "patient@demo.test",
  role: "user",
  accountStatus: "active",
  emailVerified: true,
};

describe("normalizeSessionUser", () => {
  it("accepts an active verified user with a valid role", () => {
    expect(normalizeSessionUser(base)).toMatchObject({ id: "u1", role: "user", accountStatus: "active" });
  });

  it("treats missing accountStatus as active (backend contract)", () => {
    const { accountStatus: _omit, ...rest } = base;
    void _omit;
    expect(normalizeSessionUser(rest)?.accountStatus).toBe("active");
  });

  it("rejects suspended or invalid accountStatus", () => {
    expect(normalizeSessionUser({ ...base, accountStatus: "suspended" })).toBeNull();
    expect(normalizeSessionUser({ ...base, accountStatus: 123 })).toBeNull();
    expect(normalizeSessionUser({ ...base, accountStatus: "" })).toBeNull();
  });

  it("rejects unverified accounts", () => {
    expect(normalizeSessionUser({ ...base, emailVerified: false })).toBeNull();
    expect(normalizeSessionUser({ ...base, emailVerified: undefined })).toBeNull();
  });

  it("rejects unknown or missing roles", () => {
    expect(normalizeSessionUser({ ...base, role: "superadmin" })).toBeNull();
    expect(normalizeSessionUser({ ...base, role: undefined })).toBeNull();
  });

  it("returns null for missing user", () => {
    expect(normalizeSessionUser(null)).toBeNull();
    expect(normalizeSessionUser(undefined)).toBeNull();
  });
});
