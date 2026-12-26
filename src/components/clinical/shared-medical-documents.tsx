"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { Download, Eye, FileText, Loader2 } from "lucide-react";

import { PatientStatusPill } from "@/components/patient/patient-ui";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import {
  MEDICAL_DOCUMENT_CATEGORY_LABELS,
  formatFileSize,
  medicalDocumentsApi,
  type MedicalDocument,
} from "@/lib/api/medical-documents";
import { formatDhakaDateTime } from "@/lib/booking";

/**
 * Doctor-এর জন্য patient-এর shared medical documents।
 * শুধু patient-এর explicit share করা, clean scan হওয়া document দেখানো হয়।
 */
export function SharedMedicalDocuments({
  patientId,
  appointmentId,
}: {
  patientId: string;
  appointmentId: string;
}) {
  const [previewDoc, setPreviewDoc] = useState<MedicalDocument | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const documentsQuery = useQuery({
    queryKey: ["doctor-shared-medical-documents", patientId, appointmentId],
    queryFn: () => medicalDocumentsApi.sharedForPatient(patientId, appointmentId),
    enabled: Boolean(patientId && appointmentId),
    retry: false,
  });

  const documents = documentsQuery.data?.data ?? [];

  // Unmount হলে সর্বশেষ blob URL মুক্ত করি — memory leak প্রতিরোধ।
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handlePreview = async (document: MedicalDocument) => {
    if (busyId) return;
    setBusyId(document.id);
    // আগের ডকুমেন্টের blob URL সঙ্গে সঙ্গে মুক্ত করি — stale preview প্রতিরোধ।
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }
    setPreviewDoc(document);
    setPreviewLoading(true);
    try {
      const blob = await medicalDocumentsApi.previewBlob(document.id);
      setPreviewUrl(URL.createObjectURL(blob));
    } catch (error) {
      toast.error(getApiErrorMessage(error));
      setPreviewDoc(null);
    } finally {
      setPreviewLoading(false);
      setBusyId(null);
    }
  };

  const handleDownload = async (doc: MedicalDocument) => {
    if (busyId) return;
    setBusyId(doc.id);
    try {
      const blob = await medicalDocumentsApi.downloadBlob(doc.id);
      const url = URL.createObjectURL(blob);
      const anchor = window.document.createElement("a");
      anchor.href = url;
      anchor.download = doc.originalFilename;
      window.document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    } finally {
      setBusyId(null);
    }
  };

  const closePreview = () => {
    setPreviewDoc(null);
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }
  };

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-5">
      <div className="flex flex-col gap-1">
        <h2 className="font-display text-title-md text-on-surface">Shared Medical Documents</h2>
        <p className="font-sans text-body-sm text-on-surface-variant">
          Documents the patient explicitly shared for this appointment.
        </p>
      </div>

      {documentsQuery.isLoading ? (
        <Skeleton className="h-24 w-full" />
      ) : documentsQuery.isError ? (
        <ErrorState
          message={getApiErrorMessage(documentsQuery.error)}
          onRetry={() => void documentsQuery.refetch()}
        />
      ) : documents.length === 0 ? (
        <EmptyState
          title="No shared documents"
          description="The patient has not shared any medical documents for this appointment."
        />
      ) : (
        <div className="flex flex-col gap-2">
          {documents.map((document) => (
            <div
              key={document.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-outline bg-background p-4"
            >
              <div className="flex min-w-0 items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-soft-mint text-deep-teal">
                  <FileText className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="flex min-w-0 flex-col gap-1">
                  <span className="font-display text-title-md text-on-surface">{document.title}</span>
                  <span className="font-sans text-body-sm text-on-surface-variant">
                    {MEDICAL_DOCUMENT_CATEGORY_LABELS[document.category]} •{" "}
                    {formatFileSize(document.sizeBytes)}
                  </span>
                  <span className="font-sans text-label-md tabular-nums text-on-surface-variant">
                    {formatDhakaDateTime(document.createdAt)}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <PatientStatusPill label="Shared" tone="success" />
                <button
                  type="button"
                  onClick={() => void handlePreview(document)}
                  disabled={busyId === document.id}
                  className="inline-flex items-center gap-1.5 rounded-full border border-outline px-3 py-1.5 font-sans text-label-md text-on-surface transition-colors hover:bg-surface-container disabled:opacity-50"
                >
                  {busyId === document.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  Preview
                </button>
                <button
                  type="button"
                  onClick={() => void handleDownload(document)}
                  disabled={busyId === document.id}
                  className="inline-flex items-center gap-1.5 rounded-full bg-deep-teal px-3 py-1.5 font-sans text-label-md text-on-primary transition-colors hover:bg-primary disabled:opacity-50"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  Download
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog open={Boolean(previewDoc)} onOpenChange={(open) => !open && closePreview()}>
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{previewDoc?.title ?? "Document preview"}</DialogTitle>
            <DialogDescription>
              {previewDoc
                ? `${MEDICAL_DOCUMENT_CATEGORY_LABELS[previewDoc.category]} • ${formatFileSize(previewDoc.sizeBytes)}`
                : ""}
            </DialogDescription>
          </DialogHeader>
          {previewLoading ? (
            <Skeleton className="h-64 w-full rounded-xl" />
          ) : previewUrl && previewDoc ? (
            previewDoc.mimeType === "application/pdf" ? (
              <iframe
                title={`Preview of ${previewDoc.title}`}
                src={previewUrl}
                className="h-[60vh] w-full rounded-xl border border-outline"
              />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewUrl}
                alt={`Preview of ${previewDoc.title}`}
                className="max-h-[60vh] w-full rounded-xl border border-outline object-contain"
              />
            )
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
