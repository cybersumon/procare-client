"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { toast } from "react-toastify";
import {
  CalendarClock,
  ClipboardCheck,
  Download,
  FileText,
  Loader2,
  Printer,
  Search,
  ShieldAlert,
} from "lucide-react";

import { HealthTimeline } from "@/components/clinical/health-timeline";
import { DiagnosticBookingsPanel } from "@/components/clinical/diagnostic-bookings-panel";
import { MedicalDocumentsPanel } from "@/components/clinical/medical-documents-panel";
import { PrescriptionPrintView } from "@/components/clinical/prescription-print";
import { PatientAvatar, PatientStatusPill } from "@/components/patient/patient-ui";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Pagination } from "@/components/ui/pagination";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { consultationsApi, type ConsultationHistoryItem } from "@/lib/api/patient";
import { formatDhakaDateTime } from "@/lib/booking";

type RecordCategory = "all" | "prescription" | "summary";

const CATEGORIES: Array<{ key: RecordCategory; label: string }> = [
  { key: "all", label: "All" },
  { key: "prescription", label: "Prescriptions" },
  { key: "summary", label: "Visit Summaries" },
];

function categoryOf(item: ConsultationHistoryItem): Exclude<RecordCategory, "all"> {
  return item.prescriptions.length > 0 ? "prescription" : "summary";
}

/** Follow-up booking link — মূল doctor ও appointment reference সহ। */
function followUpHref(item: ConsultationHistoryItem): string | null {
  if (!item.doctorId) return null;
  const query = new URLSearchParams({ followUpOf: item.appointmentId });
  return `/doctors/${item.doctorId}/book?${query.toString()}`;
}

export default function PatientMedicalRecordsPage() {
  const [category, setCategory] = useState<RecordCategory>("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [previewItem, setPreviewItem] = useState<ConsultationHistoryItem | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [printAppointmentId, setPrintAppointmentId] = useState<string | null>(null);

  const historyQuery = useQuery({
    queryKey: ["patient-consultations", "records", page],
    queryFn: () => consultationsApi.history({ page, limit: 10 }),
  });

  const printQuery = useQuery({
    queryKey: ["patient-prescription-print", printAppointmentId],
    queryFn: () => consultationsApi.prescription(printAppointmentId!),
    enabled: Boolean(printAppointmentId),
    retry: false,
  });

  const items = useMemo(() => historyQuery.data?.data ?? [], [historyQuery.data]);

  const visible = useMemo(() => {
    return items.filter((item) => {
      if (category !== "all" && categoryOf(item) !== category) return false;
      if (!search.trim()) return true;
      const needle = search.trim().toLowerCase();
      return `${item.doctorName} ${item.clinic} ${item.symptoms.join(" ")} ${item.notes} ${item.diagnosis ?? ""} ${item.clinicalAdvice ?? ""}`
        .toLowerCase()
        .includes(needle);
    });
  }, [items, category, search]);

  const handleDownload = async (item: ConsultationHistoryItem) => {
    if (downloadingId) return;
    setDownloadingId(item.appointmentId);
    try {
      const blob = await consultationsApi.downloadNotes(item.appointmentId);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `ProCare-clinical-note-${item.appointmentId}.txt`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start gap-3 rounded-xl border border-mint-accent bg-soft-mint p-4">
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-deep-teal text-on-primary">
          <ShieldAlert className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="flex flex-col gap-0.5">
          <h2 className="font-display text-title-md text-deep-teal">
            Private clinical records
          </h2>
          <p className="font-sans text-body-sm text-on-surface">
            Records shown here belong only to your patient account and are available for completed
            consultations. Clinical notes can be downloaded as a text file.
          </p>
        </div>
      </div>

      <MedicalDocumentsPanel />

      {/* Diagnostic bookings — existing page-এ যোগ করা হয়েছে (নতুন page/nav নয়)। */}
      <DiagnosticBookingsPanel />

      {/* Unified health timeline — authorized existing records একত্রে */}
      <HealthTimeline />

      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
            Prescriptions &amp; Visit Summaries
          </h1>
          <p className="font-sans text-body-md text-on-surface-variant">
            View clinical notes and prescriptions recorded by verified ProCare doctors.
          </p>
        </div>

        <div
          className="flex w-fit items-center gap-1 overflow-x-auto rounded-full border border-outline bg-surface p-1"
          role="tablist"
          aria-label="Filter medical records"
        >
          {CATEGORIES.map((item) => {
            const active = category === item.key;
            return (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setCategory(item.key)}
                className={`shrink-0 rounded-full px-4 py-1.5 font-sans text-label-md transition-colors ${
                  active
                    ? "bg-deep-teal text-on-primary"
                    : "text-on-surface-variant hover:text-on-surface"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="relative w-full lg:w-72">
        <Search
          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-on-surface-variant"
          aria-hidden="true"
        />
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search doctor, clinic or symptom..."
          aria-label="Search medical records"
          className="w-full rounded-full border border-outline bg-surface py-2 pl-10 pr-4 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
        />
      </div>

      {historyQuery.isLoading ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Skeleton className="h-40 rounded-xl" />
          <Skeleton className="h-40 rounded-xl" />
        </div>
      ) : historyQuery.isError ? (
        <ErrorState
          message={getApiErrorMessage(historyQuery.error)}
          onRetry={() => void historyQuery.refetch()}
        />
      ) : visible.length === 0 ? (
        <EmptyState
          title="No medical records found"
          description="Completed consultation records will appear here once a doctor records clinical notes."
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {visible.map((item) => {
              const isPrescription = categoryOf(item) === "prescription";
              return (
                <article
                  key={item.consultationId}
                  className="flex flex-col justify-between gap-4 rounded-xl border border-outline bg-surface p-5"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-4">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-soft-mint text-deep-teal">
                        {isPrescription ? (
                          <FileText className="h-5 w-5" aria-hidden="true" />
                        ) : (
                          <ClipboardCheck className="h-5 w-5" aria-hidden="true" />
                        )}
                      </span>
                      <div className="flex min-w-0 flex-col gap-1">
                        <PatientStatusPill
                          label={isPrescription ? "Prescription" : "Visit Summary"}
                          tone="success"
                        />
                        <h2 className="font-display text-title-md text-on-surface">
                          {isPrescription
                            ? `${item.prescriptions.length} prescription${item.prescriptions.length === 1 ? "" : "s"} recorded`
                            : "Clinical visit summary"}
                        </h2>
                        <span className="font-sans text-body-sm text-on-surface-variant">
                          {item.doctorName} • {item.clinic}
                        </span>
                      </div>
                    </div>
                    <span className="shrink-0 font-sans text-label-md tabular-nums text-on-surface-variant">
                      {formatDhakaDateTime(item.date)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-outline pt-3">
                    <span className="font-sans text-body-sm text-on-surface-variant">
                      {item.symptoms.length > 0
                        ? `Symptoms: ${item.symptoms.slice(0, 2).join(", ")}`
                        : "No symptoms recorded"}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setPreviewItem(item)}
                        className="rounded-full border border-outline px-4 py-1.5 font-sans text-label-md text-on-surface transition-colors hover:bg-surface-container"
                      >
                        Preview
                      </button>
                      {item.followUpDate && followUpHref(item) ? (
                        <Link
                          href={followUpHref(item) as string}
                          className="inline-flex items-center gap-1.5 rounded-full border border-deep-teal px-4 py-1.5 font-sans text-label-md text-deep-teal transition-colors hover:bg-soft-mint"
                        >
                          <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                          Book Follow-up
                        </Link>
                      ) : null}
                      {item.prescriptionStatus === "finalized" ? (
                        <button
                          type="button"
                          onClick={() => setPrintAppointmentId(item.appointmentId)}
                          className="inline-flex items-center gap-1.5 rounded-full border border-outline px-4 py-1.5 font-sans text-label-md text-on-surface transition-colors hover:bg-surface-container"
                        >
                          <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                          Print
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => void handleDownload(item)}
                        disabled={downloadingId === item.appointmentId}
                        className="inline-flex items-center gap-1.5 rounded-full bg-deep-teal px-4 py-1.5 font-sans text-label-md text-on-primary transition-colors hover:bg-primary disabled:opacity-70"
                      >
                        {downloadingId === item.appointmentId ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                          <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        Download
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          <Pagination
            page={page}
            limit={historyQuery.data?.limit ?? 10}
            total={historyQuery.data?.total ?? 0}
            onPageChange={setPage}
          />
        </>
      )}

      <Dialog open={Boolean(previewItem)} onOpenChange={(open) => !open && setPreviewItem(null)}>
        <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
          {previewItem ? (
            <>
              <DialogHeader>
                <DialogTitle>Clinical Record Preview</DialogTitle>
                <DialogDescription>
                  {previewItem.doctorName} • {previewItem.clinic} •{" "}
                  {formatDhakaDateTime(previewItem.date)}
                </DialogDescription>
              </DialogHeader>

              <div className="flex flex-col gap-4">
                <div className="flex items-center gap-3">
                  <PatientAvatar name={previewItem.doctorName} size="sm" />
                  <div className="flex flex-col">
                    <span className="font-display text-title-md text-on-surface">
                      {previewItem.doctorName}
                    </span>
                    <span className="font-sans text-body-sm text-on-surface-variant">
                      {previewItem.mode === "online" ? "Online consultation" : "In-person visit"}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col gap-1 rounded-lg bg-background p-4">
                  <span className="font-sans text-label-md text-on-surface-variant">Symptoms</span>
                  <span className="font-sans text-body-md text-on-surface">
                    {previewItem.symptoms.length > 0
                      ? previewItem.symptoms.join(", ")
                      : "Not reported"}
                  </span>
                </div>

                {previewItem.diagnosis ? (
                  <div className="flex flex-col gap-1 rounded-lg bg-background p-4">
                    <span className="font-sans text-label-md text-on-surface-variant">Diagnosis</span>
                    <p className="whitespace-pre-wrap font-sans text-body-md text-on-surface">
                      {previewItem.diagnosis}
                    </p>
                  </div>
                ) : null}

                <div className="flex flex-col gap-1 rounded-lg bg-background p-4">
                  <span className="font-sans text-label-md text-on-surface-variant">
                    Clinical notes
                  </span>
                  <p className="whitespace-pre-wrap font-sans text-body-md text-on-surface">
                    {previewItem.notes || "No notes recorded."}
                  </p>
                </div>

                {previewItem.clinicalAdvice ? (
                  <div className="flex flex-col gap-1 rounded-lg bg-background p-4">
                    <span className="font-sans text-label-md text-on-surface-variant">
                      Clinical advice
                    </span>
                    <p className="whitespace-pre-wrap font-sans text-body-md text-on-surface">
                      {previewItem.clinicalAdvice}
                    </p>
                  </div>
                ) : null}

                {previewItem.followUpDate ? (
                  <div className="flex flex-col gap-2 rounded-lg bg-background p-4">
                    <span className="font-sans text-label-md text-on-surface-variant">
                      Follow-up date
                    </span>
                    <p className="font-sans text-body-md tabular-nums text-on-surface">
                      {previewItem.followUpDate}
                    </p>
                    {followUpHref(previewItem) ? (
                      <Link
                        href={followUpHref(previewItem) as string}
                        onClick={() => setPreviewItem(null)}
                        className="inline-flex w-fit items-center gap-1.5 rounded-full bg-deep-teal px-4 py-1.5 font-sans text-label-md text-on-primary transition-colors hover:bg-primary"
                      >
                        <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                        Book Follow-up with {previewItem.doctorName}
                      </Link>
                    ) : null}
                  </div>
                ) : null}

                <div className="flex flex-col gap-2 rounded-lg bg-background p-4">
                  <span className="font-sans text-label-md text-on-surface-variant">
                    Prescriptions
                  </span>
                  {previewItem.prescriptions.length === 0 ? (
                    <span className="font-sans text-body-md text-on-surface">
                      None recorded
                    </span>
                  ) : (
                    <ul className="flex flex-col gap-2">
                      {previewItem.prescriptions.map((prescription, index) => (
                        <li
                          key={`${prescription.name}-${index}`}
                          className="flex flex-col gap-1 rounded-md border border-outline bg-surface p-3"
                        >
                          <span className="font-sans text-label-lg text-on-surface">
                            {prescription.name}
                            {prescription.strength ? ` — ${prescription.strength}` : ""}
                          </span>
                          <span className="font-sans text-body-sm text-on-surface-variant">
                            {[
                              prescription.dosage,
                              prescription.frequency,
                              prescription.duration,
                              prescription.route,
                            ]
                              .filter(Boolean)
                              .join(" • ") || "As directed"}
                          </span>
                          {prescription.instructions ? (
                            <span className="font-sans text-body-sm text-on-surface">
                              {prescription.instructions}
                            </span>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Link
                    href={`/dashboard/appointments/${previewItem.appointmentId}`}
                    className="font-sans text-label-md text-deep-teal hover:underline"
                  >
                    View appointment details
                  </Link>
                  <button
                    type="button"
                    onClick={() => void handleDownload(previewItem)}
                    disabled={downloadingId === previewItem.appointmentId}
                    className="inline-flex items-center gap-1.5 rounded-full bg-deep-teal px-4 py-2 font-sans text-label-md text-on-primary disabled:opacity-70"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    Download clinical note
                  </button>
                </div>
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(printAppointmentId)}
        onOpenChange={(open) => !open && setPrintAppointmentId(null)}
      >
        <DialogContent className="max-h-[90vh] max-w-4xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Prescription Print View</DialogTitle>
            <DialogDescription>
              Print-ready prescription generated from your finalized clinical record.
            </DialogDescription>
          </DialogHeader>
          {printQuery.isLoading ? (
            <Skeleton className="h-64 w-full rounded-xl" />
          ) : printQuery.isError ? (
            <ErrorState
              message={getApiErrorMessage(printQuery.error)}
              onRetry={() => void printQuery.refetch()}
            />
          ) : printQuery.data?.data ? (
            <PrescriptionPrintView data={printQuery.data.data} />
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
