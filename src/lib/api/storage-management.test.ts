import { describe, expect, it } from "vitest";

import {
  formatStorageBytes,
  getProviderStatus,
  isConfigComplete,
  providerDescription,
  providerDisplayName,
  type StorageConfig,
} from "@/lib/api/storage-management";

function makeConfig(overrides: Partial<StorageConfig> = {}): StorageConfig {
  return {
    id: "cfg-1",
    provider: "s3",
    providerLabel: "Amazon S3",
    label: "AWS S3",
    isDefault: false,
    enabled: true,
    localDir: null,
    bucket: "procare-medical-docs",
    region: "ap-southeast-1",
    endpoint: "https://s3.ap-southeast-1.amazonaws.com",
    accountId: null,
    forcePathStyle: false,
    sse: "AES256",
    kmsKeyId: null,
    accessKeyIdMasked: "••••MPLE",
    secretAccessKeyMasked: "••••CRET",
    hasAccessKeyId: true,
    hasSecretAccessKey: true,
    lastTestedAt: null,
    lastTestStatus: "untested",
    lastTestMessage: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

describe("storage management helpers", () => {
  it("formats byte sizes", () => {
    expect(formatStorageBytes(0)).toBe("0 B");
    expect(formatStorageBytes(512)).toBe("512 B");
    expect(formatStorageBytes(2048)).toBe("2.0 KB");
    expect(formatStorageBytes(5 * 1024 * 1024)).toBe("5.0 MB");
    expect(formatStorageBytes(2 * 1024 * 1024 * 1024)).toBe("2.00 GB");
    expect(formatStorageBytes(-1)).toBe("0 B");
  });

  it("returns provider display names and descriptions", () => {
    expect(providerDisplayName("s3")).toBe("Amazon S3");
    expect(providerDisplayName("r2")).toBe("Cloudflare R2");
    expect(providerDisplayName("local")).toBe("Local Storage");
    expect(providerDescription("s3")).toMatch(/server-side encryption/);
    expect(providerDescription("r2")).toMatch(/zero egress/);
    expect(providerDescription("local")).toMatch(/persistent disk/);
  });

  it("derives provider status from real backend fields only", () => {
    expect(getProviderStatus(makeConfig({ lastTestStatus: "success" }))).toEqual({
      label: "Connected",
      tone: "success",
    });
    expect(getProviderStatus(makeConfig({ lastTestStatus: "failed" }))).toEqual({
      label: "Failed",
      tone: "danger",
    });
    expect(getProviderStatus(makeConfig({ lastTestStatus: "untested" }))).toEqual({
      label: "Not tested",
      tone: "warning",
    });
    expect(getProviderStatus(makeConfig({ enabled: false }))).toEqual({
      label: "Disabled",
      tone: "neutral",
    });
  });

  it("detects incomplete configurations", () => {
    expect(isConfigComplete(makeConfig())).toBe(true);
    expect(isConfigComplete(makeConfig({ bucket: null }))).toBe(false);
    expect(isConfigComplete(makeConfig({ hasSecretAccessKey: false }))).toBe(false);
    expect(
      isConfigComplete(
        makeConfig({ provider: "local", localDir: "/var/procare/medical", bucket: null }),
      ),
    ).toBe(true);
    expect(isConfigComplete(makeConfig({ provider: "local", localDir: null }))).toBe(false);
    expect(
      isConfigComplete(
        makeConfig({
          provider: "r2",
          accountId: "a".repeat(32),
          bucket: "procare-medical-docs",
        }),
      ),
    ).toBe(true);
    expect(isConfigComplete(makeConfig({ provider: "r2", accountId: null }))).toBe(false);
  });
});
