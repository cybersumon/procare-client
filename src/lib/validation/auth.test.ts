import { describe, expect, it } from "vitest";

import { loginSchema, registerSchema } from "@/lib/validation/auth";

describe("loginSchema", () => {
  it("accepts valid credentials", () => {
    expect(loginSchema.safeParse({ email: "patient@demo.test", password: "secret" }).success).toBe(
      true,
    );
  });

  it("rejects invalid email and empty password", () => {
    expect(loginSchema.safeParse({ email: "not-an-email", password: "secret" }).success).toBe(false);
    expect(loginSchema.safeParse({ email: "patient@demo.test", password: "" }).success).toBe(false);
  });
});

describe("registerSchema", () => {
  const valid = {
    name: "Demo Patient",
    email: "patient@demo.test",
    password: "Password1",
    confirmPassword: "Password1",
  };

  it("accepts a valid registration", () => {
    expect(registerSchema.safeParse(valid).success).toBe(true);
  });

  it("enforces password policy", () => {
    expect(registerSchema.safeParse({ ...valid, password: "short", confirmPassword: "short" }).success).toBe(false);
    expect(
      registerSchema.safeParse({ ...valid, password: "alllowercase", confirmPassword: "alllowercase" }).success,
    ).toBe(false);
    expect(
      registerSchema.safeParse({ ...valid, password: "ALLUPPERCASE", confirmPassword: "ALLUPPERCASE" }).success,
    ).toBe(false);
  });

  it("requires matching passwords", () => {
    expect(registerSchema.safeParse({ ...valid, confirmPassword: "Different1" }).success).toBe(false);
  });
});
