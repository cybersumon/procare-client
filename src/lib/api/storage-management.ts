import { api } from "@/lib/api/client";
import type { ApiSuccess } from "@/lib/api/types";

export type StorageProviderKind = "local" | "s3" | "r2";

export interface StorageConfig {
  id: string;
  provider: StorageProviderKind;
  providerLabel: string;
  label: string;
  isDefault: boolean;
  enabled: boolean;
  localDir: string | null;
  bucket: string | null;
  region: string | null;
  endpoint: string | null;
  accountId: string | null;
  forcePathStyle: boolean;
  sse: string | null;
  kmsKeyId: string | null;
  accessKeyIdMasked: string | null;
  secretAccessKeyMasked: string | null;
  hasAccessKeyId: boolean;
  hasSecretAccessKey: boolean;
  lastTestedAt: string | null;
  lastTestStatus: "untested" | "success" | "failed";
  lastTestMessage: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StorageUsageSummary {
  totalDocuments: number;
  totalBytes: number;
  byProvider: Array<{ provider: string; documents: number; bytes: number }>;
}

export interface StorageAuditEntry {
  id: string;
  configId: string | null;
  provider: StorageProviderKind | null;
  action: string;
  outcome: "success" | "failed" | "denied";
  metadata: Record<string, string | number | boolean | null>;
  createdAt: string;
}

export interface ScannerHealth {
  provider: "clamav" | "disabled";
  configured: boolean;
  reachable: boolean;
  reason: string | null;
}

export interface StorageOverview {
  configs: StorageConfig[];
  defaultConfigId: string | null;
  usage: StorageUsageSummary;
  environmentHealth: { provider: string; ok: boolean; reason: string | null };
  secretPersistenceAvailable: boolean;
  scannerHealth: ScannerHealth;
  policy: { maxFileBytes: number | null; maxPatientBytes: number | null };
  audit: StorageAuditEntry[];
}

export interface ConnectionTestStep {
  step: string;
  ok: boolean;
  detail: string;
}

export interface ConnectionTestResult {
  ok: boolean;
  steps: ConnectionTestStep[];
  durationMs: number;
  message: string;
}

export interface StorageConfigInput {
  provider: StorageProviderKind;
  label: string;
  enabled?: boolean;
  isDefault?: boolean;
  localDir?: string;
  bucket?: string;
  region?: string;
  endpoint?: string;
  accountId?: string;
  accessKeyId?: string;
  secretAccessKey?: string;
  forcePathStyle?: boolean;
  sse?: string;
  kmsKeyId?: string;
}

export const storageManagementApi = {
  overview: () => api.get<ApiSuccess<StorageOverview>>("/api/medical-documents/admin/storage"),

  createConfig: (body: StorageConfigInput) =>
    api.post<ApiSuccess<StorageConfig>>("/api/medical-documents/admin/storage/configs", body),

  updateConfig: (id: string, body: Partial<StorageConfigInput>) =>
    api.patch<ApiSuccess<StorageConfig>>(
      `/api/medical-documents/admin/storage/configs/${encodeURIComponent(id)}`,
      body,
    ),

  setDefault: (id: string) =>
    api.post<ApiSuccess<StorageConfig>>(
      `/api/medical-documents/admin/storage/configs/${encodeURIComponent(id)}/default`,
    ),

  removeConfig: (id: string) =>
    api.delete<ApiSuccess<string>>(
      `/api/medical-documents/admin/storage/configs/${encodeURIComponent(id)}`,
    ),

  testConnection: (id: string) =>
    api.post<{ success: boolean; data: ConnectionTestResult }>(
      `/api/medical-documents/admin/storage/configs/${encodeURIComponent(id)}/test`,
    ),

  configUsage: (id: string) =>
    api.get<ApiSuccess<{ documents: number }>>(
      `/api/medical-documents/admin/storage/configs/${encodeURIComponent(id)}/usage`,
    ),

  audit: (limit = 50) =>
    api.get<ApiSuccess<StorageAuditEntry[]>>("/api/medical-documents/admin/storage/audit", {
      query: { limit },
    }),

  updatePolicy: (body: { maxFileBytes?: number; maxPatientBytes?: number }) =>
    api.patch<ApiSuccess<{ maxFileBytes: number | null; maxPatientBytes: number | null }>>(
      "/api/medical-documents/admin/storage/policy",
      body,
    ),
};

/** Bytes কে পাঠযোগ্য আকারে দেখাই। */
export function formatStorageBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

/** Provider-এর জন্য প্রদর্শনযোগ্য নাম। */
export function providerDisplayName(provider: StorageProviderKind): string {
  if (provider === "s3") return "Amazon S3";
  if (provider === "r2") return "Cloudflare R2";
  return "Local Storage";
}

/** Provider-এর সংক্ষিপ্ত বর্ণনা। */
export function providerDescription(provider: StorageProviderKind): string {
  if (provider === "s3") {
    return "Durable object storage with server-side encryption and private bucket access.";
  }
  if (provider === "r2") {
    return "S3-compatible object storage with zero egress fees and AES-256 encryption.";
  }
  return "Private filesystem directory on a persistent disk. Not suitable for serverless hosts.";
}

/** Configuration-এর connection status নির্ধারণ — শুধু প্রকৃত backend ডেটা থেকে। */
export function getProviderStatus(config: StorageConfig): {
  label: string;
  tone: "success" | "danger" | "warning" | "neutral";
} {
  if (!config.enabled) return { label: "Disabled", tone: "neutral" };
  if (config.lastTestStatus === "success") return { label: "Connected", tone: "success" };
  if (config.lastTestStatus === "failed") return { label: "Failed", tone: "danger" };
  return { label: "Not tested", tone: "warning" };
}

/** Configuration-এ প্রয়োজনীয় field পূরণ হয়েছে কিনা। */
export function isConfigComplete(config: StorageConfig): boolean {
  if (config.provider === "local") return Boolean(config.localDir);
  if (config.provider === "r2") {
    return Boolean(config.accountId && config.bucket && config.hasAccessKeyId && config.hasSecretAccessKey);
  }
  return Boolean(config.bucket && config.region && config.hasAccessKeyId && config.hasSecretAccessKey);
}
