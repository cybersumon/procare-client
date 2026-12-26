import { API_BASE_URL, ApiError, api } from "@/lib/api/client";
import { getAccessToken } from "@/lib/auth/token";
import type { ApiSuccess } from "@/lib/api/types";

export const MEDICAL_DOCUMENT_CATEGORIES = [
  "laboratory_report",
  "diagnostic_report",
  "xray",
  "mri",
  "ct_scan",
  "ultrasound",
  "prescription",
  "discharge_summary",
  "medical_certificate",
  "other",
] as const;

export type MedicalDocumentCategory = (typeof MEDICAL_DOCUMENT_CATEGORIES)[number];

export const MEDICAL_DOCUMENT_CATEGORY_LABELS: Record<MedicalDocumentCategory, string> = {
  laboratory_report: "Laboratory report",
  diagnostic_report: "Diagnostic report",
  xray: "X-ray",
  mri: "MRI",
  ct_scan: "CT scan",
  ultrasound: "Ultrasound",
  prescription: "Prescription",
  discharge_summary: "Discharge summary",
  medical_certificate: "Medical certificate",
  other: "Other medical document",
};

export type MedicalDocumentScanStatus =
  | "pending"
  | "clean"
  | "infected"
  | "scan_failed"
  | "scanner_unavailable"
  | "unscanned";

export type MedicalDocumentStatus = "active" | "quarantined" | "pending_deletion" | "deleted";

export interface MedicalDocument {
  id: string;
  patientId: string;
  appointmentId: string | null;
  consultationId: string | null;
  uploadedBy: string;
  uploadedByRole: string;
  title: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  category: MedicalDocumentCategory;
  description: string | null;
  scanStatus: MedicalDocumentScanStatus;
  scanDetail: string | null;
  status: MedicalDocumentStatus;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MedicalDocumentShare {
  id: string;
  documentId: string;
  doctorUserId: string;
  appointmentId: string | null;
  expiresAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

export interface MedicalDocumentAuditEntry {
  id: string;
  documentId: string | null;
  action: string;
  outcome: "success" | "denied" | "failed";
  actorRole: string | null;
  metadata: Record<string, string | number | boolean | null>;
  createdAt: string;
}

export interface MedicalDocumentListResponse {
  success: true;
  data: MedicalDocument[];
  total: number;
  page: number;
  limit: number;
}

export interface UploadMedicalDocumentInput {
  file: File;
  title: string;
  category: MedicalDocumentCategory;
  description?: string;
  appointmentId?: string;
}

export const MAX_MEDICAL_FILE_BYTES = 20 * 1024 * 1024;

/** Scan অবস্থা অনুযায়ী ব্যবহারকারী-বান্ধব লেবেল ও tone। */
export function getScanStatusDisplay(scanStatus: MedicalDocumentScanStatus): {
  label: string;
  tone: "success" | "warning" | "danger" | "neutral";
} {
  switch (scanStatus) {
    case "clean":
      return { label: "Scan passed", tone: "success" };
    case "infected":
      return { label: "Blocked: malware detected", tone: "danger" };
    case "pending":
      return { label: "Scan pending", tone: "warning" };
    case "scan_failed":
      return { label: "Scan failed", tone: "danger" };
    case "scanner_unavailable":
      return { label: "Scanner unavailable", tone: "warning" };
    case "unscanned":
      return { label: "Not scanned", tone: "warning" };
    default:
      return { label: "Unknown", tone: "neutral" };
  }
}

/** Document preview/download করা যাবে কিনা — quarantined/infected/deleted কখনো নয়। */
export function isDocumentRetrievable(document: MedicalDocument): boolean {
  return document.status === "active" && document.scanStatus === "clean";
}

/** Bytes কে পাঠযোগ্য আকারে দেখাই। */
export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Client-side pre-check — server-ই চূড়ান্ত যাচাই করে। */
export function validateMedicalFileClient(file: File): string | null {
  const allowed = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
  if (!allowed.includes(file.type)) {
    return "Only PDF, JPEG, PNG and WebP files are accepted.";
  }
  if (file.size === 0) return "File is empty.";
  if (file.size > MAX_MEDICAL_FILE_BYTES) return "File exceeds the 20 MiB limit.";
  return null;
}

async function fetchDocumentBlob(
  documentId: string,
  mode: "preview" | "download",
  retryOn401 = true,
): Promise<Blob> {
  const headers = new Headers();
  const token = await getAccessToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const response = await fetch(
    `${API_BASE_URL}/api/medical-documents/${encodeURIComponent(documentId)}/${mode}`,
    { method: "GET", headers, credentials: "include" },
  );

  if (response.status === 401 && retryOn401) {
    return fetchDocumentBlob(documentId, mode, false);
  }

  if (!response.ok) {
    let message = "";
    try {
      const body = (await response.json()) as { message?: unknown };
      if (typeof body.message === "string") message = body.message;
    } catch {
      // Binary নয় এমন error body parse না হলে generic message।
    }
    throw new ApiError(response.status, message);
  }

  return response.blob();
}

export const medicalDocumentsApi = {
  list: (query: { page?: number; limit?: number; category?: string; search?: string } = {}) =>
    api.get<MedicalDocumentListResponse>("/api/medical-documents", { query: { ...query } }),

  get: (id: string) => api.get<ApiSuccess<MedicalDocument>>(`/api/medical-documents/${id}`),

  /**
   * Raw binary upload — backend `express.raw` body গ্রহণ করে এবং metadata
   * header-এ আসে। Authorization token সহ fetch করি।
   */
  upload: async (input: UploadMedicalDocumentInput): Promise<ApiSuccess<MedicalDocument>> => {
    const send = async (retryOn401: boolean): Promise<ApiSuccess<MedicalDocument>> => {
      const headers = new Headers({
        "Content-Type": input.file.type,
        "X-Document-Title": input.title,
        "X-Document-Category": input.category,
        "X-Document-Filename": input.file.name,
      });
      if (input.description) headers.set("X-Document-Description", input.description);
      if (input.appointmentId) headers.set("X-Document-Appointment-Id", input.appointmentId);

      const token = await getAccessToken();
      if (token) headers.set("Authorization", `Bearer ${token}`);

      const response = await fetch(`${API_BASE_URL}/api/medical-documents`, {
        method: "POST",
        headers,
        credentials: "include",
        body: input.file,
      });

      if (response.status === 401 && retryOn401) {
        return send(false);
      }

      let parsed: unknown = null;
      try {
        parsed = await response.json();
      } catch {
        parsed = null;
      }

      if (!response.ok) {
        const message =
          parsed && typeof parsed === "object" && "message" in parsed
            ? String((parsed as { message?: unknown }).message ?? "")
            : "";
        throw new ApiError(response.status, message, parsed);
      }

      return parsed as ApiSuccess<MedicalDocument>;
    };

    return send(true);
  },

  update: (
    id: string,
    body: { title?: string; category?: MedicalDocumentCategory; description?: string | null },
  ) => api.patch<ApiSuccess<MedicalDocument>>(`/api/medical-documents/${id}`, body),

  remove: (id: string) => api.delete<ApiSuccess<string>>(`/api/medical-documents/${id}`),

  previewBlob: (id: string) => fetchDocumentBlob(id, "preview"),
  downloadBlob: (id: string) => fetchDocumentBlob(id, "download"),

  listShares: (id: string) =>
    api.get<ApiSuccess<MedicalDocumentShare[]>>(`/api/medical-documents/${id}/shares`),

  createShare: (
    id: string,
    body: { doctorUserId: string; appointmentId?: string; expiresAt?: string },
  ) => api.post<ApiSuccess<MedicalDocumentShare>>(`/api/medical-documents/${id}/shares`, body),

  revokeShare: (id: string, shareId: string) =>
    api.delete<ApiSuccess<string>>(`/api/medical-documents/${id}/shares/${shareId}`),

  audit: (id: string) =>
    api.get<ApiSuccess<MedicalDocumentAuditEntry[]>>(`/api/medical-documents/${id}/audit`),

  sharedForPatient: (patientId: string, appointmentId: string) =>
    api.get<ApiSuccess<MedicalDocument[]>>(
      `/api/medical-documents/doctor/patients/${encodeURIComponent(patientId)}`,
      { query: { appointmentId } },
    ),
};
