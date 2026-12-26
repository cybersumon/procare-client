import { describe, expect, it } from "vitest";

import {
  MAX_MEDICAL_FILE_BYTES,
  MEDICAL_DOCUMENT_CATEGORIES,
  MEDICAL_DOCUMENT_CATEGORY_LABELS,
  formatFileSize,
  getScanStatusDisplay,
  isDocumentRetrievable,
  validateMedicalFileClient,
  type MedicalDocument,
} from "@/lib/api/medical-documents";

function makeDocument(overrides: Partial<MedicalDocument> = {}): MedicalDocument {
  return {
    id: "doc-1",
    patientId: "patient-1",
    appointmentId: null,
    consultationId: null,
    uploadedBy: "patient-1",
    uploadedByRole: "user",
    title: "Blood test",
    originalFilename: "blood.pdf",
    mimeType: "application/pdf",
    sizeBytes: 1024,
    sha256: "a".repeat(64),
    category: "laboratory_report",
    description: null,
    scanStatus: "clean",
    scanDetail: null,
    status: "active",
    deletedAt: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

describe("medical document helpers", () => {
  it("exposes all ten categories with labels", () => {
    expect(MEDICAL_DOCUMENT_CATEGORIES).toHaveLength(10);
    for (const category of MEDICAL_DOCUMENT_CATEGORIES) {
      expect(MEDICAL_DOCUMENT_CATEGORY_LABELS[category]).toBeTruthy();
    }
  });

  it("maps scan statuses to readable labels and tones", () => {
    expect(getScanStatusDisplay("clean")).toEqual({ label: "Scan passed", tone: "success" });
    expect(getScanStatusDisplay("infected").tone).toBe("danger");
    expect(getScanStatusDisplay("pending").tone).toBe("warning");
    expect(getScanStatusDisplay("scan_failed").tone).toBe("danger");
    expect(getScanStatusDisplay("scanner_unavailable").tone).toBe("warning");
    expect(getScanStatusDisplay("unscanned").tone).toBe("warning");
  });

  it("only allows retrieval of active, clean documents", () => {
    expect(isDocumentRetrievable(makeDocument())).toBe(true);
    expect(isDocumentRetrievable(makeDocument({ status: "quarantined" }))).toBe(false);
    expect(isDocumentRetrievable(makeDocument({ scanStatus: "infected" }))).toBe(false);
    expect(isDocumentRetrievable(makeDocument({ scanStatus: "pending" }))).toBe(false);
    expect(isDocumentRetrievable(makeDocument({ status: "pending_deletion" }))).toBe(false);
    expect(isDocumentRetrievable(makeDocument({ status: "deleted" }))).toBe(false);
  });

  it("formats file sizes", () => {
    expect(formatFileSize(0)).toBe("0 B");
    expect(formatFileSize(512)).toBe("512 B");
    expect(formatFileSize(2048)).toBe("2.0 KB");
    expect(formatFileSize(5 * 1024 * 1024)).toBe("5.0 MB");
    expect(formatFileSize(-1)).toBe("0 B");
  });

  it("validates file type, emptiness and size on the client", () => {
    const pdf = new File([new Uint8Array([1, 2, 3])], "report.pdf", { type: "application/pdf" });
    expect(validateMedicalFileClient(pdf)).toBeNull();

    const svg = new File(["<svg/>"], "vector.svg", { type: "image/svg+xml" });
    expect(validateMedicalFileClient(svg)).toMatch(/Only PDF, JPEG, PNG and WebP/);

    const empty = new File([], "empty.pdf", { type: "application/pdf" });
    expect(validateMedicalFileClient(empty)).toMatch(/empty/);

    const huge = new File([new Uint8Array(MAX_MEDICAL_FILE_BYTES + 1)], "big.pdf", {
      type: "application/pdf",
    });
    expect(validateMedicalFileClient(huge)).toMatch(/20 MiB/);
  });
});
