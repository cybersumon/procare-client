"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import {
  Download,
  Eye,
  FileText,
  History,
  Loader2,
  Pencil,
  Search,
  Share2,
  Trash2,
  Upload,
} from "lucide-react";

import { PatientStatusPill } from "@/components/patient/patient-ui";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FormField } from "@/components/ui/form-field";
import { Pagination } from "@/components/ui/pagination";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { appointmentsApi } from "@/lib/api/appointments";
import { getApiErrorMessage } from "@/lib/api/client";
import {
  MEDICAL_DOCUMENT_CATEGORIES,
  MEDICAL_DOCUMENT_CATEGORY_LABELS,
  formatFileSize,
  getScanStatusDisplay,
  isDocumentRetrievable,
  medicalDocumentsApi,
  validateMedicalFileClient,
  type MedicalDocument,
  type MedicalDocumentCategory,
} from "@/lib/api/medical-documents";
import { formatDhakaDateTime } from "@/lib/booking";

const PAGE_LIMIT = 9;

/** Scan tone → PatientStatusPill tone (danger/warning/neutral ম্যাপ)। */
function scanPillTone(tone: "success" | "warning" | "danger" | "neutral") {
  if (tone === "success") return "success" as const;
  if (tone === "danger") return "danger" as const;
  if (tone === "warning") return "neutral" as const;
  return "muted" as const;
}

export function MedicalDocumentsPanel() {
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [category, setCategory] = useState<MedicalDocumentCategory | "">("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const [uploadOpen, setUploadOpen] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<MedicalDocument | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [editDoc, setEditDoc] = useState<MedicalDocument | null>(null);
  const [shareDoc, setShareDoc] = useState<MedicalDocument | null>(null);
  const [auditDoc, setAuditDoc] = useState<MedicalDocument | null>(null);
  const [deleteDoc, setDeleteDoc] = useState<MedicalDocument | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Upload form state
  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadCategory, setUploadCategory] = useState<MedicalDocumentCategory>("laboratory_report");
  const [uploadDescription, setUploadDescription] = useState("");
  const [uploadAppointmentId, setUploadAppointmentId] = useState("");
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Edit form state
  const [editTitle, setEditTitle] = useState("");
  const [editCategory, setEditCategory] = useState<MedicalDocumentCategory>("other");
  const [editDescription, setEditDescription] = useState("");

  // Share form state
  const [shareDoctorId, setShareDoctorId] = useState("");
  const [shareAppointmentId, setShareAppointmentId] = useState("");
  const [shareExpiresAt, setShareExpiresAt] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 350);
    return () => clearTimeout(timer);
  }, [search]);

  // Unmount হলে সর্বশেষ blob URL মুক্ত করি — memory leak প্রতিরোধ।
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const documentsQuery = useQuery({
    queryKey: ["medical-documents", page, category, debouncedSearch],
    queryFn: () =>
      medicalDocumentsApi.list({
        page,
        limit: PAGE_LIMIT,
        category: category || undefined,
        search: debouncedSearch || undefined,
      }),
  });

  const appointmentsQuery = useQuery({
    queryKey: ["patient-appointments", "medical-documents"],
    queryFn: () => appointmentsApi.mine({ page: 1, limit: 50 }),
  });

  const sharesQuery = useQuery({
    queryKey: ["medical-document-shares", shareDoc?.id],
    queryFn: () => medicalDocumentsApi.listShares(shareDoc!.id),
    enabled: Boolean(shareDoc?.id),
  });

  const auditQuery = useQuery({
    queryKey: ["medical-document-audit", auditDoc?.id],
    queryFn: () => medicalDocumentsApi.audit(auditDoc!.id),
    enabled: Boolean(auditDoc?.id),
  });

  const documents = useMemo(() => documentsQuery.data?.data ?? [], [documentsQuery.data]);

  // Share করার যোগ্য doctor — শুধু যাদের সঙ্গে appointment আছে (server-ও এটাই যাচাই করে)।
  const eligibleDoctors = useMemo(() => {
    const map = new Map<string, string>();
    for (const appointment of appointmentsQuery.data?.data ?? []) {
      if (appointment.doctorUserId && appointment.doctorName) {
        map.set(appointment.doctorUserId, appointment.doctorName);
      }
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [appointmentsQuery.data]);

  const uploadMutation = useMutation({
    mutationFn: () =>
      medicalDocumentsApi.upload({
        file: uploadFile!,
        title: uploadTitle.trim(),
        category: uploadCategory,
        description: uploadDescription.trim() || undefined,
        appointmentId: uploadAppointmentId || undefined,
      }),
    onSuccess: (result) => {
      toast.success(
        result.data.scanStatus === "clean"
          ? "Document uploaded and scanned."
          : "Document uploaded. It stays quarantined until the security scan passes.",
      );
      setUploadOpen(false);
      setUploadTitle("");
      setUploadDescription("");
      setUploadAppointmentId("");
      setUploadFile(null);
      setUploadError(null);
      setPage(1);
      void queryClient.invalidateQueries({ queryKey: ["medical-documents"] });
    },
    onError: (error) => {
      const message = getApiErrorMessage(error);
      setUploadError(message);
      toast.error(message);
    },
  });

  const editMutation = useMutation({
    mutationFn: () =>
      medicalDocumentsApi.update(editDoc!.id, {
        title: editTitle.trim(),
        category: editCategory,
        description: editDescription.trim() || null,
      }),
    onSuccess: () => {
      toast.success("Document details updated.");
      setEditDoc(null);
      void queryClient.invalidateQueries({ queryKey: ["medical-documents"] });
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  });

  const deleteMutation = useMutation({
    mutationFn: () => medicalDocumentsApi.remove(deleteDoc!.id),
    onSuccess: () => {
      toast.success("Document deleted. Access has been revoked.");
      setDeleteDoc(null);
      void queryClient.invalidateQueries({ queryKey: ["medical-documents"] });
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  });

  const shareMutation = useMutation({
    mutationFn: () =>
      medicalDocumentsApi.createShare(shareDoc!.id, {
        doctorUserId: shareDoctorId,
        appointmentId: shareAppointmentId || undefined,
        expiresAt: shareExpiresAt ? new Date(shareExpiresAt).toISOString() : undefined,
      }),
    onSuccess: () => {
      toast.success("Document shared with the selected doctor.");
      setShareDoctorId("");
      setShareAppointmentId("");
      setShareExpiresAt("");
      void queryClient.invalidateQueries({ queryKey: ["medical-document-shares", shareDoc?.id] });
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  });

  const revokeMutation = useMutation({
    mutationFn: (shareId: string) => medicalDocumentsApi.revokeShare(shareDoc!.id, shareId),
    onSuccess: () => {
      toast.success("Access revoked.");
      void queryClient.invalidateQueries({ queryKey: ["medical-document-shares", shareDoc?.id] });
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  });

  const handlePreview = async (document: MedicalDocument) => {
    if (busyId) return;
    setBusyId(document.id);
    // আগের ডকুমেন্টের blob URL সঙ্গে সঙ্গে মুক্ত করি — নতুন ডকুমেন্টের preview-তে
    // পুরোনো ফাইল দেখানোর ঝুঁকি থাকে না।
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

  const openEdit = (document: MedicalDocument) => {
    setEditDoc(document);
    setEditTitle(document.title);
    setEditCategory(document.category);
    setEditDescription(document.description ?? "");
  };

  const closePreview = () => {
    setPreviewDoc(null);
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }
  };

  const handleFileChange = (file: File | null) => {
    setUploadError(null);
    if (!file) {
      setUploadFile(null);
      return;
    }
    const problem = validateMedicalFileClient(file);
    if (problem) {
      setUploadError(problem);
      setUploadFile(null);
      return;
    }
    setUploadFile(file);
    if (!uploadTitle.trim()) {
      setUploadTitle(file.name.replace(/\.[^.]+$/, "").slice(0, 150));
    }
  };

  const submitUpload = () => {
    if (!uploadFile) {
      setUploadError("Please choose a file to upload.");
      return;
    }
    if (!uploadTitle.trim()) {
      setUploadError("Please enter a document title.");
      return;
    }
    setUploadError(null);
    uploadMutation.mutate();
  };

  return (
    <section className="flex flex-col gap-4 rounded-xl border border-outline bg-surface p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex flex-col gap-1">
          <h2 className="font-display text-title-lg text-on-surface">My Medical Documents</h2>
          <p className="font-sans text-body-sm text-on-surface-variant">
            Upload reports, scans and certificates. Documents stay private until you explicitly share
            them with a doctor.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setUploadError(null);
            setUploadOpen(true);
          }}
          className="inline-flex w-fit items-center gap-1.5 rounded-full bg-deep-teal px-4 py-2 font-sans text-label-md text-on-primary transition-colors hover:bg-primary"
        >
          <Upload className="h-4 w-4" aria-hidden="true" />
          Upload document
        </button>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative w-full sm:max-w-xs">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-on-surface-variant"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="Search documents..."
            aria-label="Search medical documents"
            className="w-full rounded-full border border-outline bg-surface py-2 pl-10 pr-4 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>
        <label className="sr-only" htmlFor="medical-document-category-filter">
          Filter by category
        </label>
        <select
          id="medical-document-category-filter"
          value={category}
          onChange={(event) => {
            setCategory(event.target.value as MedicalDocumentCategory | "");
            setPage(1);
          }}
          className="w-full rounded-full border border-outline bg-surface px-4 py-2 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary sm:w-56"
        >
          <option value="">All categories</option>
          {MEDICAL_DOCUMENT_CATEGORIES.map((value) => (
            <option key={value} value={value}>
              {MEDICAL_DOCUMENT_CATEGORY_LABELS[value]}
            </option>
          ))}
        </select>
      </div>

      {documentsQuery.isLoading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          <Skeleton className="h-44 rounded-xl" />
          <Skeleton className="h-44 rounded-xl" />
          <Skeleton className="h-44 rounded-xl" />
        </div>
      ) : documentsQuery.isError ? (
        <ErrorState
          message={getApiErrorMessage(documentsQuery.error)}
          onRetry={() => void documentsQuery.refetch()}
        />
      ) : documents.length === 0 ? (
        <EmptyState
          title="No medical documents yet"
          description="Upload a laboratory report, scan or certificate to keep it safely in your account."
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {documents.map((document) => {
              const scan = getScanStatusDisplay(document.scanStatus);
              const retrievable = isDocumentRetrievable(document);
              return (
                <article
                  key={document.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-outline bg-background p-4"
                >
                  <div className="flex flex-col gap-2">
                    <div className="flex items-start justify-between gap-2">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-soft-mint text-deep-teal">
                        <FileText className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <PatientStatusPill label={scan.label} tone={scanPillTone(scan.tone)} />
                    </div>
                    <h3 className="font-display text-title-md text-on-surface">{document.title}</h3>
                    <span className="font-sans text-body-sm text-on-surface-variant">
                      {MEDICAL_DOCUMENT_CATEGORY_LABELS[document.category]} •{" "}
                      {formatFileSize(document.sizeBytes)}
                    </span>
                    <span className="font-sans text-label-md tabular-nums text-on-surface-variant">
                      {formatDhakaDateTime(document.createdAt)}
                    </span>
                    {!retrievable ? (
                      <p className="font-sans text-body-sm text-error">
                        Unavailable until the security scan passes.
                      </p>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 border-t border-outline pt-3">
                    <button
                      type="button"
                      onClick={() => void handlePreview(document)}
                      disabled={!retrievable || busyId === document.id}
                      className="inline-flex items-center gap-1.5 rounded-full border border-outline px-3 py-1.5 font-sans text-label-md text-on-surface transition-colors hover:bg-surface-container disabled:opacity-50"
                    >
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      Preview
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDownload(document)}
                      disabled={!retrievable || busyId === document.id}
                      className="inline-flex items-center gap-1.5 rounded-full border border-outline px-3 py-1.5 font-sans text-label-md text-on-surface transition-colors hover:bg-surface-container disabled:opacity-50"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      Download
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(document)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-outline px-3 py-1.5 font-sans text-label-md text-on-surface transition-colors hover:bg-surface-container"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setShareDoc(document)}
                      disabled={!retrievable}
                      className="inline-flex items-center gap-1.5 rounded-full border border-deep-teal px-3 py-1.5 font-sans text-label-md text-deep-teal transition-colors hover:bg-soft-mint disabled:opacity-50"
                    >
                      <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Share
                    </button>
                    <button
                      type="button"
                      onClick={() => setAuditDoc(document)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-outline px-3 py-1.5 font-sans text-label-md text-on-surface transition-colors hover:bg-surface-container"
                    >
                      <History className="h-3.5 w-3.5" aria-hidden="true" />
                      Activity
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteDoc(document)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-error/40 px-3 py-1.5 font-sans text-label-md text-error transition-colors hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Delete
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          <Pagination
            page={page}
            limit={documentsQuery.data?.limit ?? PAGE_LIMIT}
            total={documentsQuery.data?.total ?? 0}
            onPageChange={setPage}
          />
        </>
      )}

      {/* Upload dialog */}
      <Dialog open={uploadOpen} onOpenChange={(open) => !open && setUploadOpen(false)}>
        <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Upload medical document</DialogTitle>
            <DialogDescription>
              PDF, JPEG, PNG or WebP up to 20 MiB. Files are scanned before they become available.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-4">
            <FormField id="medical-document-file" label="File" required>
              <input
                ref={fileInputRef}
                id="medical-document-file"
                type="file"
                accept="application/pdf,image/jpeg,image/png,image/webp"
                onChange={(event) => handleFileChange(event.target.files?.[0] ?? null)}
                className="w-full rounded-md border border-outline bg-surface px-3 py-2 font-sans text-body-sm text-on-surface"
              />
            </FormField>

            <FormField id="medical-document-title" label="Title" required>
              <input
                id="medical-document-title"
                type="text"
                value={uploadTitle}
                maxLength={150}
                onChange={(event) => setUploadTitle(event.target.value)}
                placeholder="e.g. Complete blood count report"
                className="w-full rounded-md border border-outline bg-surface px-3 py-2 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </FormField>

            <FormField id="medical-document-category" label="Category" required>
              <select
                id="medical-document-category"
                value={uploadCategory}
                onChange={(event) =>
                  setUploadCategory(event.target.value as MedicalDocumentCategory)
                }
                className="w-full rounded-md border border-outline bg-surface px-3 py-2 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
              >
                {MEDICAL_DOCUMENT_CATEGORIES.map((value) => (
                  <option key={value} value={value}>
                    {MEDICAL_DOCUMENT_CATEGORY_LABELS[value]}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField id="medical-document-appointment" label="Link to appointment (optional)">
              <select
                id="medical-document-appointment"
                value={uploadAppointmentId}
                onChange={(event) => setUploadAppointmentId(event.target.value)}
                className="w-full rounded-md border border-outline bg-surface px-3 py-2 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
              >
                <option value="">No appointment</option>
                {(appointmentsQuery.data?.data ?? []).map((appointment) => (
                  <option key={appointment.id} value={appointment.id}>
                    {appointment.doctorName} • {formatDhakaDateTime(appointment.startAt)}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField id="medical-document-description" label="Description (optional)">
              <textarea
                id="medical-document-description"
                value={uploadDescription}
                maxLength={500}
                rows={3}
                onChange={(event) => setUploadDescription(event.target.value)}
                className="w-full rounded-md border border-outline bg-surface px-3 py-2 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </FormField>

            {uploadError ? (
              <p role="alert" className="font-sans text-body-sm text-error">
                {uploadError}
              </p>
            ) : null}

            {uploadMutation.isPending ? (
              <div className="flex items-center gap-2 font-sans text-body-sm text-on-surface-variant">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Uploading and scanning…
              </div>
            ) : null}
          </div>

          <DialogFooter>
            <button
              type="button"
              onClick={() => setUploadOpen(false)}
              disabled={uploadMutation.isPending}
              className="rounded-full border border-outline px-4 py-2 font-sans text-label-md text-on-surface disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={submitUpload}
              disabled={uploadMutation.isPending}
              className="inline-flex items-center gap-1.5 rounded-full bg-deep-teal px-4 py-2 font-sans text-label-md text-on-primary disabled:opacity-60"
            >
              {uploadMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Upload className="h-4 w-4" aria-hidden="true" />
              )}
              Upload
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Preview dialog */}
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

      {/* Edit metadata dialog */}
      <Dialog open={Boolean(editDoc)} onOpenChange={(open) => !open && setEditDoc(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit document details</DialogTitle>
            <DialogDescription>Update the title, category or description.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4">
            <FormField id="edit-document-title" label="Title" required>
              <input
                id="edit-document-title"
                type="text"
                value={editTitle}
                maxLength={150}
                onChange={(event) => setEditTitle(event.target.value)}
                className="w-full rounded-md border border-outline bg-surface px-3 py-2 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </FormField>
            <FormField id="edit-document-category" label="Category" required>
              <select
                id="edit-document-category"
                value={editCategory}
                onChange={(event) => setEditCategory(event.target.value as MedicalDocumentCategory)}
                className="w-full rounded-md border border-outline bg-surface px-3 py-2 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
              >
                {MEDICAL_DOCUMENT_CATEGORIES.map((value) => (
                  <option key={value} value={value}>
                    {MEDICAL_DOCUMENT_CATEGORY_LABELS[value]}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField id="edit-document-description" label="Description (optional)">
              <textarea
                id="edit-document-description"
                value={editDescription}
                maxLength={500}
                rows={3}
                onChange={(event) => setEditDescription(event.target.value)}
                className="w-full rounded-md border border-outline bg-surface px-3 py-2 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </FormField>
          </div>
          <DialogFooter>
            <button
              type="button"
              onClick={() => setEditDoc(null)}
              disabled={editMutation.isPending}
              className="rounded-full border border-outline px-4 py-2 font-sans text-label-md text-on-surface disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => editMutation.mutate()}
              disabled={editMutation.isPending || !editTitle.trim()}
              className="rounded-full bg-deep-teal px-4 py-2 font-sans text-label-md text-on-primary disabled:opacity-60"
            >
              {editMutation.isPending ? "Saving…" : "Save changes"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Share dialog */}
      <Dialog open={Boolean(shareDoc)} onOpenChange={(open) => !open && setShareDoc(null)}>
        <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Share document</DialogTitle>
            <DialogDescription>
              Only doctors you have an appointment with can be selected. You can revoke access at any
              time.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-4">
            <FormField id="share-doctor" label="Doctor" required>
              <select
                id="share-doctor"
                value={shareDoctorId}
                onChange={(event) => setShareDoctorId(event.target.value)}
                className="w-full rounded-md border border-outline bg-surface px-3 py-2 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
              >
                <option value="">Select a doctor</option>
                {eligibleDoctors.map((doctor) => (
                  <option key={doctor.id} value={doctor.id}>
                    {doctor.name}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField id="share-appointment" label="Appointment (optional)">
              <select
                id="share-appointment"
                value={shareAppointmentId}
                onChange={(event) => setShareAppointmentId(event.target.value)}
                className="w-full rounded-md border border-outline bg-surface px-3 py-2 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
              >
                <option value="">Any active appointment</option>
                {(appointmentsQuery.data?.data ?? [])
                  .filter((appointment) => !shareDoctorId || appointment.doctorUserId === shareDoctorId)
                  .map((appointment) => (
                    <option key={appointment.id} value={appointment.id}>
                      {appointment.doctorName} • {formatDhakaDateTime(appointment.startAt)}
                    </option>
                  ))}
              </select>
            </FormField>

            <FormField id="share-expiry" label="Expires (optional)">
              <input
                id="share-expiry"
                type="datetime-local"
                value={shareExpiresAt}
                onChange={(event) => setShareExpiresAt(event.target.value)}
                className="w-full rounded-md border border-outline bg-surface px-3 py-2 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </FormField>

            <button
              type="button"
              onClick={() => shareMutation.mutate()}
              disabled={shareMutation.isPending || !shareDoctorId}
              className="inline-flex w-fit items-center gap-1.5 rounded-full bg-deep-teal px-4 py-2 font-sans text-label-md text-on-primary disabled:opacity-60"
            >
              <Share2 className="h-4 w-4" aria-hidden="true" />
              {shareMutation.isPending ? "Sharing…" : "Share document"}
            </button>

            <div className="flex flex-col gap-2 border-t border-outline pt-4">
              <h3 className="font-display text-title-md text-on-surface">Current shares</h3>
              {sharesQuery.isLoading ? (
                <Skeleton className="h-16 w-full" />
              ) : sharesQuery.isError ? (
                <p className="font-sans text-body-sm text-error">
                  {getApiErrorMessage(sharesQuery.error)}
                </p>
              ) : (sharesQuery.data?.data ?? []).length === 0 ? (
                <p className="font-sans text-body-sm text-on-surface-variant">
                  This document is not shared with anyone.
                </p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {(sharesQuery.data?.data ?? []).map((share) => {
                    const doctorName =
                      eligibleDoctors.find((doctor) => doctor.id === share.doctorUserId)?.name ??
                      "Doctor";
                    const revoked = Boolean(share.revokedAt);
                    const expired =
                      !revoked && share.expiresAt ? new Date(share.expiresAt) < new Date() : false;
                    return (
                      <li
                        key={share.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-outline bg-background p-3"
                      >
                        <div className="flex flex-col">
                          <span className="font-sans text-label-lg text-on-surface">{doctorName}</span>
                          <span className="font-sans text-body-sm text-on-surface-variant">
                            {revoked
                              ? "Revoked"
                              : expired
                                ? "Expired"
                                : share.expiresAt
                                  ? `Expires ${formatDhakaDateTime(share.expiresAt)}`
                                  : "No expiry"}
                          </span>
                        </div>
                        {!revoked ? (
                          <button
                            type="button"
                            onClick={() => revokeMutation.mutate(share.id)}
                            disabled={revokeMutation.isPending}
                            className="rounded-full border border-error/40 px-3 py-1.5 font-sans text-label-md text-error disabled:opacity-60"
                          >
                            Revoke
                          </button>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Access history dialog */}
      <Dialog open={Boolean(auditDoc)} onOpenChange={(open) => !open && setAuditDoc(null)}>
        <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Document activity</DialogTitle>
            <DialogDescription>
              Every upload, view, download, share and deletion is recorded.
            </DialogDescription>
          </DialogHeader>
          {auditQuery.isLoading ? (
            <Skeleton className="h-32 w-full" />
          ) : auditQuery.isError ? (
            <ErrorState
              message={getApiErrorMessage(auditQuery.error)}
              onRetry={() => void auditQuery.refetch()}
            />
          ) : (auditQuery.data?.data ?? []).length === 0 ? (
            <p className="font-sans text-body-sm text-on-surface-variant">No activity recorded yet.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {(auditQuery.data?.data ?? []).map((entry) => (
                <li
                  key={entry.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-outline bg-background p-3"
                >
                  <div className="flex flex-col">
                    <span className="font-sans text-label-lg text-on-surface">
                      {entry.action.replace(/_/g, " ")}
                    </span>
                    <span className="font-sans text-body-sm text-on-surface-variant">
                      {entry.actorRole ?? "system"} • {entry.outcome}
                    </span>
                  </div>
                  <span className="font-sans text-label-md tabular-nums text-on-surface-variant">
                    {formatDhakaDateTime(entry.createdAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteDoc)}
        onOpenChange={(open) => !open && setDeleteDoc(null)}
        title="Delete this document?"
        description="The document will be removed from storage and all sharing access will be revoked immediately. This cannot be undone."
        confirmLabel="Delete document"
        destructive
        isPending={deleteMutation.isPending}
        onConfirm={() => deleteMutation.mutate()}
      />
    </section>
  );
}
