"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  FileCheck2,
  Plus,
  Printer,
  Trash2,
  Video,
} from "lucide-react";

import { PrescriptionPrintView } from "@/components/clinical/prescription-print";
import { SharedMedicalDocuments } from "@/components/clinical/shared-medical-documents";
import { PatientStatusPill, appointmentTone } from "@/components/patient/patient-ui";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FormField } from "@/components/ui/form-field";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { appointmentsApi } from "@/lib/api/appointments";
import { doctorApi } from "@/lib/api/doctor";
import { consultationsApi } from "@/lib/api/patient";
import {
  formatDhakaDateTime,
  formatLocalDate,
  formatSlotTime,
  getAppointmentStatusLabel,
} from "@/lib/booking";
import { hasPrescriptionNameError, isFollowUpDateAllowed } from "@/lib/clinical";
import { nextDoctorStatus } from "@/lib/doctor";

interface PrescriptionRow {
  name: string;
  strength: string;
  dosage: string;
  frequency: string;
  duration: string;
  route: string;
  instructions: string;
}

const EMPTY_PRESCRIPTION: PrescriptionRow = {
  name: "",
  strength: "",
  dosage: "",
  frequency: "",
  duration: "",
  route: "",
  instructions: "",
};

interface ConsultationDraft {
  symptomsText: string;
  notes: string;
  privateNotes: string;
  diagnosis: string;
  clinicalAdvice: string;
  followUpDate: string;
  prescriptions: PrescriptionRow[];
}

function toRow(item: Partial<PrescriptionRow>): PrescriptionRow {
  return {
    name: item.name ?? "",
    strength: item.strength ?? "",
    dosage: item.dosage ?? "",
    frequency: item.frequency ?? "",
    duration: item.duration ?? "",
    route: item.route ?? "",
    instructions: item.instructions ?? "",
  };
}

export default function DoctorConsultationDetailsPage() {
  const params = useParams<{ id: string }>();
  const appointmentId = params.id;
  const queryClient = useQueryClient();

  // Draft null থাকলে server record থেকে দেখাই; doctor edit করলে draft সেট হয়।
  const [draft, setDraft] = useState<ConsultationDraft | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [statusTarget, setStatusTarget] = useState<{
    status: "in_progress" | "completed";
    label: string;
  } | null>(null);
  const [meetingOpen, setMeetingOpen] = useState(false);
  const [finalizeOpen, setFinalizeOpen] = useState(false);
  const [amendOpen, setAmendOpen] = useState(false);
  const [amendReason, setAmendReason] = useState("");
  const [amendError, setAmendError] = useState<string | null>(null);
  const [printOpen, setPrintOpen] = useState(false);

  const appointmentQuery = useQuery({
    queryKey: ["doctor-appointment", appointmentId],
    queryFn: () => appointmentsApi.get(appointmentId),
    enabled: Boolean(appointmentId),
  });
  const appointment = appointmentQuery.data?.data;

  const consultationQuery = useQuery({
    queryKey: ["doctor-consultation", appointmentId],
    queryFn: () => doctorApi.consultation(appointmentId),
    enabled: Boolean(appointmentId) && ["in_progress", "completed"].includes(appointment?.status ?? ""),
    retry: false,
  });

  const record = consultationQuery.data?.data;
  const prescriptionStatus = record?.prescriptionStatus ?? "draft";
  const isFinalized = prescriptionStatus === "finalized";

  const symptomsText = draft?.symptomsText ?? record?.symptoms.join(", ") ?? "";
  const notes = draft?.notes ?? record?.notes ?? "";
  const privateNotes = draft?.privateNotes ?? "";
  const diagnosis = draft?.diagnosis ?? record?.diagnosis ?? "";
  const clinicalAdvice = draft?.clinicalAdvice ?? record?.clinicalAdvice ?? "";
  const followUpDate = draft?.followUpDate ?? record?.followUpDate ?? "";
  const prescriptions: PrescriptionRow[] =
    draft?.prescriptions ?? (record?.prescriptions ?? []).map(toRow);

  const updateDraft = (patch: Partial<ConsultationDraft>) => {
    setDraft({
      symptomsText,
      notes,
      privateNotes,
      diagnosis,
      clinicalAdvice,
      followUpDate,
      prescriptions,
      ...patch,
    });
  };

  const historyQuery = useQuery({
    queryKey: ["doctor-patient-history", appointment?.patientId, appointmentId],
    queryFn: () => doctorApi.patientHistory(appointment!.patientId, appointmentId, { limit: 10 }),
    enabled: Boolean(appointment?.patientId) && ["confirmed", "in_progress"].includes(appointment?.status ?? ""),
    retry: false,
  });

  const printQuery = useQuery({
    queryKey: ["prescription-print", appointmentId],
    queryFn: () => consultationsApi.prescription(appointmentId),
    enabled: printOpen && isFinalized,
    retry: false,
  });

  const buildPayload = () => {
    const symptoms = symptomsText
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
    const cleanedPrescriptions = prescriptions
      .map((row) => ({
        name: row.name.trim(),
        ...(row.strength.trim() ? { strength: row.strength.trim() } : {}),
        ...(row.dosage.trim() ? { dosage: row.dosage.trim() } : {}),
        ...(row.frequency.trim() ? { frequency: row.frequency.trim() } : {}),
        ...(row.duration.trim() ? { duration: row.duration.trim() } : {}),
        ...(row.route.trim() ? { route: row.route.trim() } : {}),
        ...(row.instructions.trim() ? { instructions: row.instructions.trim() } : {}),
      }))
      .filter((row) => row.name.length > 0);
    return {
      symptoms,
      notes: notes.trim(),
      ...(privateNotes.trim() ? { privateNotes: privateNotes.trim() } : {}),
      ...(diagnosis.trim() ? { diagnosis: diagnosis.trim() } : {}),
      ...(clinicalAdvice.trim() ? { clinicalAdvice: clinicalAdvice.trim() } : {}),
      ...(followUpDate ? { followUpDate } : {}),
      prescriptions: cleanedPrescriptions,
    };
  };

  const saveMutation = useMutation({
    mutationFn: () => doctorApi.saveConsultation(appointmentId, buildPayload()),
    onSuccess: () => {
      toast.success("Consultation draft saved.");
      setFormError(null);
      setDraft(null);
      void queryClient.invalidateQueries({ queryKey: ["doctor-consultation", appointmentId] });
    },
    onError: (error) => {
      const message = getApiErrorMessage(error);
      setFormError(message);
      toast.error(message);
    },
  });

  const finalizeMutation = useMutation({
    mutationFn: () => doctorApi.finalizeConsultation(appointmentId),
    onSuccess: () => {
      toast.success("Prescription finalized.");
      setFinalizeOpen(false);
      setDraft(null);
      void queryClient.invalidateQueries({ queryKey: ["doctor-consultation", appointmentId] });
    },
    onError: (error) => {
      setFinalizeOpen(false);
      toast.error(getApiErrorMessage(error));
    },
  });

  const amendMutation = useMutation({
    mutationFn: () =>
      doctorApi.amendConsultation(appointmentId, {
        reason: amendReason.trim(),
        ...buildPayload(),
      }),
    onSuccess: () => {
      toast.success("Prescription amendment recorded.");
      setAmendOpen(false);
      setAmendReason("");
      setAmendError(null);
      setDraft(null);
      void queryClient.invalidateQueries({ queryKey: ["doctor-consultation", appointmentId] });
    },
    onError: (error) => {
      const message = getApiErrorMessage(error);
      setAmendError(message);
      toast.error(message);
    },
  });

  const statusMutation = useMutation({
    mutationFn: (status: "in_progress" | "completed") =>
      doctorApi.updateAppointmentStatus(appointmentId, { status }),
    onSuccess: () => {
      toast.success("Appointment status updated.");
      setStatusTarget(null);
      void queryClient.invalidateQueries({ queryKey: ["doctor-appointment", appointmentId] });
      void queryClient.invalidateQueries({ queryKey: ["doctor-consultation", appointmentId] });
      void queryClient.invalidateQueries({ queryKey: ["doctor-queue"] });
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  });

  const meetingMutation = useMutation({
    mutationFn: () => doctorApi.startMeeting(appointmentId),
    onSuccess: (response) => {
      const access = response.data;
      setMeetingOpen(false);
      const url = `${access.roomUrl}${access.roomUrl.includes("?") ? "&" : "?"}t=${encodeURIComponent(access.token)}`;
      window.open(url, "_blank", "noopener,noreferrer");
      toast.success("Meeting access issued. Opening secure room.");
    },
    onError: (error) => {
      setMeetingOpen(false);
      toast.error(getApiErrorMessage(error));
    },
  });

  const downloadMutation = useMutation({
    mutationFn: () => doctorApi.downloadNotes(appointmentId),
    onSuccess: (blob) => {
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `consultation-${appointmentId}.txt`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  });

  if (appointmentQuery.isLoading) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-32 w-full rounded-xl" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  if (appointmentQuery.isError || !appointment) {
    return (
      <ErrorState
        message={getApiErrorMessage(appointmentQuery.error)}
        onRetry={() => void appointmentQuery.refetch()}
      />
    );
  }

  const next = nextDoctorStatus(appointment.status);
  const isInProgress = appointment.status === "in_progress";
  const canReadConsultation = ["in_progress", "completed"].includes(appointment.status);
  const canStartMeeting =
    appointment.mode === "online" && ["confirmed", "in_progress"].includes(appointment.status);
  const history = historyQuery.data?.data ?? [];
  const medicalProfile = historyQuery.data?.medicalProfile ?? null;
  // Draft editable শুধু in-progress visit-এ; finalized হলে amendment flow।
  const editable = isInProgress && !isFinalized;
  const canFinalize = isInProgress && !isFinalized && Boolean(record);
  const canAmend = isFinalized && ["in_progress", "completed"].includes(appointment.status);

  const handleSave = (event: React.FormEvent) => {
    event.preventDefault();
    if (!notes.trim()) {
      setFormError("Please enter consultation observations before saving.");
      return;
    }
    const invalidPrescription = prescriptions.some((row) => hasPrescriptionNameError(row));
    if (invalidPrescription) {
      setFormError("Each prescription row needs a medicine name.");
      return;
    }
    if (!isFollowUpDateAllowed(followUpDate, appointment.localDate)) {
      setFormError("Follow-up date cannot be before the consultation date.");
      return;
    }
    setFormError(null);
    saveMutation.mutate();
  };

  const handleAmendSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (amendMutation.isPending) return;
    if (amendReason.trim().length < 3) {
      setAmendError("Amendment reason must be at least 3 characters.");
      return;
    }
    if (!notes.trim()) {
      setAmendError("Consultation observations are required.");
      return;
    }
    setAmendError(null);
    amendMutation.mutate();
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <Link
            href="/dashboard/doctor/consultations"
            className="inline-flex items-center gap-1.5 font-sans text-label-md text-deep-teal hover:text-primary"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Consultations
          </Link>
          <span className="font-sans text-label-md uppercase tracking-wider tabular-nums text-primary">
            Appointment • {appointment.bookingReference}
          </span>
          <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
            Consultation Workspace
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <PatientStatusPill
            label={getAppointmentStatusLabel(appointment.status)}
            tone={appointmentTone(appointment.status)}
          />
          {canReadConsultation ? (
            <>
              <PatientStatusPill
                label={isFinalized ? "Prescription Finalized" : "Prescription Draft"}
                tone={isFinalized ? "success" : "muted"}
              />
              <button
                type="button"
                onClick={() => downloadMutation.mutate()}
                disabled={downloadMutation.isPending}
                className="inline-flex items-center gap-1.5 rounded-full border border-outline bg-surface px-3 py-1.5 font-sans text-label-md text-on-surface transition-colors hover:bg-surface-container disabled:opacity-60"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                {downloadMutation.isPending ? "Preparing…" : "Download Notes"}
              </button>
            </>
          ) : null}
          {isFinalized ? (
            <button
              type="button"
              onClick={() => setPrintOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-deep-teal px-3 py-1.5 font-sans text-label-md text-on-primary transition-colors hover:bg-primary"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              Print Prescription
            </button>
          ) : null}
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left column */}
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-8">
          {/* Clinical notes form */}
          <section className="flex flex-col gap-4 rounded-xl border border-outline bg-surface p-5 lg:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-title-md text-on-surface">Clinical Documentation</h2>
                <p className="font-sans text-body-sm text-on-surface-variant">
                  {isFinalized
                    ? "This prescription is finalized. Corrections are recorded as amendments with history."
                    : "Draft prescription — editable while the consultation is in progress."}
                </p>
              </div>
              <span className="font-sans text-label-md tabular-nums text-on-surface-variant">
                Apt: {appointment.bookingReference}
              </span>
            </div>

            {!canReadConsultation ? (
              <div className="rounded-lg border border-outline bg-background p-4">
                <p className="font-sans text-body-md text-on-surface-variant">
                  Clinical notes become available once the consultation is in progress. Start the
                  consultation from the actions panel to begin documenting.
                </p>
              </div>
            ) : consultationQuery.isLoading ? (
              <Skeleton className="h-48 w-full rounded-xl" />
            ) : consultationQuery.isError && consultationQuery.error && !isInProgress ? (
              <p className="font-sans text-body-sm text-on-surface-variant">
                {getApiErrorMessage(consultationQuery.error)}
              </p>
            ) : (
              <form onSubmit={handleSave} className="flex flex-col gap-4" noValidate>
                <FormField
                  id="consult-symptoms"
                  label="Symptoms (comma separated)"
                  hint="Enter patient-reported symptoms separated by commas."
                >
                  <input
                    id="consult-symptoms"
                    type="text"
                    value={symptomsText}
                    onChange={(event) => updateDraft({ symptomsText: event.target.value })}
                    disabled={!editable}
                    placeholder="e.g. chest pain, shortness of breath"
                    className="rounded-lg border border-outline bg-surface px-3 py-2 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring disabled:bg-background disabled:text-on-surface-variant"
                  />
                </FormField>

                <FormField id="consult-notes" label="Consultation Observations & Summary" required>
                  <textarea
                    id="consult-notes"
                    rows={4}
                    value={notes}
                    onChange={(event) => updateDraft({ notes: event.target.value })}
                    disabled={!editable}
                    placeholder="Document your clinical observations and plan."
                    className="rounded-xl border border-outline bg-background p-3 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring disabled:text-on-surface-variant"
                  />
                </FormField>

                <FormField
                  id="consult-private-notes"
                  label="Private Doctor Notes"
                  hint="Visible only to you — never shown to the patient."
                >
                  <textarea
                    id="consult-private-notes"
                    rows={2}
                    value={privateNotes}
                    onChange={(event) => updateDraft({ privateNotes: event.target.value })}
                    disabled={!editable}
                    placeholder="Internal notes for your own reference."
                    className="rounded-xl border border-outline bg-background p-3 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring disabled:text-on-surface-variant"
                  />
                </FormField>

                <FormField id="consult-diagnosis" label="Diagnosis">
                  <input
                    id="consult-diagnosis"
                    type="text"
                    value={diagnosis}
                    onChange={(event) => updateDraft({ diagnosis: event.target.value })}
                    disabled={!editable}
                    placeholder="e.g. Acute viral upper respiratory infection"
                    className="rounded-lg border border-outline bg-surface px-3 py-2 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring disabled:bg-background disabled:text-on-surface-variant"
                  />
                </FormField>

                <FormField id="consult-advice" label="Clinical Advice">
                  <textarea
                    id="consult-advice"
                    rows={2}
                    value={clinicalAdvice}
                    onChange={(event) => updateDraft({ clinicalAdvice: event.target.value })}
                    disabled={!editable}
                    placeholder="Advice for the patient (rest, hydration, warning signs)."
                    className="rounded-xl border border-outline bg-background p-3 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring disabled:text-on-surface-variant"
                  />
                </FormField>

                <FormField
                  id="consult-followup"
                  label="Follow-up Date"
                  hint="Optional. Cannot be before the consultation date."
                >
                  <input
                    id="consult-followup"
                    type="date"
                    value={followUpDate}
                    min={appointment.localDate}
                    onChange={(event) => updateDraft({ followUpDate: event.target.value })}
                    disabled={!editable}
                    className="rounded-lg border border-outline bg-surface px-3 py-2 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring disabled:bg-background disabled:text-on-surface-variant"
                  />
                </FormField>

                {/* Structured prescriptions */}
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-sans text-label-md text-on-surface">Prescriptions</span>
                    {editable ? (
                      <button
                        type="button"
                        onClick={() =>
                          updateDraft({ prescriptions: [...prescriptions, { ...EMPTY_PRESCRIPTION }] })
                        }
                        className="inline-flex items-center gap-1 rounded-full border border-outline px-3 py-1 font-sans text-label-md text-on-surface hover:bg-surface-container"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        Add Medication
                      </button>
                    ) : null}
                  </div>
                  {prescriptions.length === 0 ? (
                    <p className="font-sans text-body-sm text-on-surface-variant">
                      No prescriptions recorded.
                    </p>
                  ) : (
                    <div className="flex flex-col gap-3">
                      {prescriptions.map((row, index) => (
                        <div
                          key={index}
                          className="flex flex-col gap-2 rounded-lg border border-outline bg-background p-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-sans text-label-md text-on-surface-variant">
                              Medicine {index + 1}
                            </span>
                            {editable ? (
                              <button
                                type="button"
                                onClick={() =>
                                  updateDraft({
                                    prescriptions: prescriptions.filter((_, i) => i !== index),
                                  })
                                }
                                aria-label={`Remove medication ${index + 1}`}
                                className="inline-flex items-center gap-1 rounded-full border border-error/40 px-2.5 py-1 font-sans text-label-sm text-error hover:bg-error/10"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                Remove
                              </button>
                            ) : null}
                          </div>
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            <input
                              type="text"
                              value={row.name}
                              disabled={!editable}
                              onChange={(event) => {
                                const next = [...prescriptions];
                                next[index] = { ...row, name: event.target.value };
                                updateDraft({ prescriptions: next });
                              }}
                              placeholder="Medicine name *"
                              aria-label={`Medicine name ${index + 1}`}
                              className="rounded-lg border border-outline bg-surface px-3 py-2 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring disabled:text-on-surface-variant"
                            />
                            <input
                              type="text"
                              value={row.strength}
                              disabled={!editable}
                              onChange={(event) => {
                                const next = [...prescriptions];
                                next[index] = { ...row, strength: event.target.value };
                                updateDraft({ prescriptions: next });
                              }}
                              placeholder="Strength (e.g. 500 mg)"
                              aria-label={`Strength ${index + 1}`}
                              className="rounded-lg border border-outline bg-surface px-3 py-2 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring disabled:text-on-surface-variant"
                            />
                            <input
                              type="text"
                              value={row.dosage}
                              disabled={!editable}
                              onChange={(event) => {
                                const next = [...prescriptions];
                                next[index] = { ...row, dosage: event.target.value };
                                updateDraft({ prescriptions: next });
                              }}
                              placeholder="Dosage (e.g. 1 tablet)"
                              aria-label={`Dosage ${index + 1}`}
                              className="rounded-lg border border-outline bg-surface px-3 py-2 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring disabled:text-on-surface-variant"
                            />
                            <input
                              type="text"
                              value={row.frequency}
                              disabled={!editable}
                              onChange={(event) => {
                                const next = [...prescriptions];
                                next[index] = { ...row, frequency: event.target.value };
                                updateDraft({ prescriptions: next });
                              }}
                              placeholder="Frequency (e.g. every 8 hours)"
                              aria-label={`Frequency ${index + 1}`}
                              className="rounded-lg border border-outline bg-surface px-3 py-2 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring disabled:text-on-surface-variant"
                            />
                            <input
                              type="text"
                              value={row.duration}
                              disabled={!editable}
                              onChange={(event) => {
                                const next = [...prescriptions];
                                next[index] = { ...row, duration: event.target.value };
                                updateDraft({ prescriptions: next });
                              }}
                              placeholder="Duration (e.g. 5 days)"
                              aria-label={`Duration ${index + 1}`}
                              className="rounded-lg border border-outline bg-surface px-3 py-2 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring disabled:text-on-surface-variant"
                            />
                            <input
                              type="text"
                              value={row.route}
                              disabled={!editable}
                              onChange={(event) => {
                                const next = [...prescriptions];
                                next[index] = { ...row, route: event.target.value };
                                updateDraft({ prescriptions: next });
                              }}
                              placeholder="Route (e.g. Oral)"
                              aria-label={`Route ${index + 1}`}
                              className="rounded-lg border border-outline bg-surface px-3 py-2 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring disabled:text-on-surface-variant"
                            />
                          </div>
                          <input
                            type="text"
                            value={row.instructions}
                            disabled={!editable}
                            onChange={(event) => {
                              const next = [...prescriptions];
                              next[index] = { ...row, instructions: event.target.value };
                              updateDraft({ prescriptions: next });
                            }}
                            placeholder="Instructions (e.g. take after meals)"
                            aria-label={`Instructions ${index + 1}`}
                            className="rounded-lg border border-outline bg-surface px-3 py-2 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring disabled:text-on-surface-variant"
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {formError ? (
                  <div role="alert" className="rounded-lg border border-error/40 bg-surface px-3 py-2">
                    <span className="font-sans text-body-sm text-error">{formError}</span>
                  </div>
                ) : null}

                {editable ? (
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <button
                      type="submit"
                      disabled={saveMutation.isPending}
                      className="inline-flex items-center gap-1.5 rounded-full border border-outline bg-surface px-5 py-2.5 font-sans text-label-lg text-on-surface transition-colors hover:bg-surface-container disabled:opacity-60"
                    >
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      {saveMutation.isPending ? "Saving…" : "Save Draft"}
                    </button>
                    {canFinalize ? (
                      <button
                        type="button"
                        onClick={() => setFinalizeOpen(true)}
                        disabled={saveMutation.isPending}
                        className="inline-flex items-center gap-1.5 rounded-full bg-deep-teal px-5 py-2.5 font-sans text-label-lg text-on-primary transition-colors hover:bg-primary disabled:opacity-60"
                      >
                        <FileCheck2 className="h-4 w-4" aria-hidden="true" />
                        Finalize Prescription
                      </button>
                    ) : null}
                  </div>
                ) : isFinalized ? (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-sans text-body-sm text-on-surface-variant">
                      Finalized prescription is read-only. Use amendment to record a correction.
                    </p>
                    {canAmend ? (
                      <button
                        type="button"
                        onClick={() => setAmendOpen(true)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-outline bg-surface px-4 py-2 font-sans text-label-md text-on-surface transition-colors hover:bg-surface-container"
                      >
                        Amend Prescription
                      </button>
                    ) : null}
                  </div>
                ) : (
                  <p className="font-sans text-body-sm text-on-surface-variant">
                    This consultation is completed and read-only.
                  </p>
                )}
              </form>
            )}
          </section>

          {/* Shared medical documents — এই appointment-এর explicit share করা ফাইল */}
          {appointment.patientId && ["confirmed", "in_progress"].includes(appointment.status) ? (
            <SharedMedicalDocuments patientId={appointment.patientId} appointmentId={appointmentId} />
          ) : null}

          {/* Patient history */}
          <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-5 lg:p-6">
            <h2 className="font-display text-title-lg text-on-surface">Clinical History</h2>
            {!["confirmed", "in_progress"].includes(appointment.status) ? (
              <p className="font-sans text-body-sm text-on-surface-variant">
                Patient history is available only during an active assigned appointment.
              </p>
            ) : historyQuery.isLoading ? (
              <Skeleton className="h-24 w-full" />
            ) : historyQuery.isError ? (
              <p className="font-sans text-body-sm text-on-surface-variant">
                {getApiErrorMessage(historyQuery.error)}
              </p>
            ) : (
              <>
                {medicalProfile ? (
                  <div className="grid grid-cols-1 gap-2 rounded-lg border border-outline bg-background p-3 sm:grid-cols-2">
                    <span className="font-sans text-body-sm text-on-surface-variant">
                      Blood group:{" "}
                      <span className="text-on-surface">{medicalProfile.bloodGroup ?? "Not provided"}</span>
                    </span>
                    <span className="font-sans text-body-sm text-on-surface-variant">
                      Allergies:{" "}
                      <span className="text-on-surface">
                        {medicalProfile.allergies.length > 0 ? medicalProfile.allergies.join(", ") : "None reported"}
                      </span>
                    </span>
                    <span className="font-sans text-body-sm text-on-surface-variant">
                      Conditions:{" "}
                      <span className="text-on-surface">
                        {medicalProfile.conditions.length > 0 ? medicalProfile.conditions.join(", ") : "None reported"}
                      </span>
                    </span>
                    <span className="font-sans text-body-sm text-on-surface-variant">
                      Medicines:{" "}
                      <span className="text-on-surface">
                        {medicalProfile.medicines.length > 0 ? medicalProfile.medicines.join(", ") : "None reported"}
                      </span>
                    </span>
                  </div>
                ) : null}
                {history.length === 0 ? (
                  <EmptyState
                    title="No shared history"
                    description="No prior consultations have been shared for this visit."
                  />
                ) : (
                  <div className="flex flex-col gap-2">
                    {history.map((item) => (
                      <div
                        key={item.consultationId}
                        className="flex flex-col gap-1 rounded-lg border border-outline bg-background p-3"
                      >
                        <span className="font-sans text-label-lg tabular-nums text-on-surface">
                          {formatDhakaDateTime(item.date)} • {item.clinic}
                        </span>
                        <span className="font-sans text-body-sm text-on-surface-variant">
                          {item.doctorName} • {item.mode === "online" ? "Online" : "In-person"}
                        </span>
                        {item.symptoms.length > 0 ? (
                          <span className="font-sans text-body-sm text-on-surface-variant">
                            Symptoms: {item.symptoms.join(", ")}
                          </span>
                        ) : null}
                        {item.notes ? (
                          <span className="font-sans text-body-sm text-on-surface">{item.notes}</span>
                        ) : null}
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </section>
        </div>

        {/* Right column */}
        <aside className="flex min-w-0 flex-col gap-6 lg:col-span-4">
          <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-5 lg:p-6">
            <h2 className="font-display text-title-md text-on-surface">Visit Metadata</h2>
            <div className="flex justify-between gap-2 font-sans text-body-sm">
              <span className="text-on-surface-variant">Facility</span>
              <span className="text-right text-on-surface">{appointment.clinic}</span>
            </div>
            <div className="flex justify-between gap-2 font-sans text-body-sm">
              <span className="text-on-surface-variant">Date &amp; Time</span>
              <span className="text-right tabular-nums text-on-surface">
                {formatLocalDate(appointment.localDate, { weekday: true, year: true })} •{" "}
                {formatSlotTime(appointment.start)}
              </span>
            </div>
            <div className="flex justify-between gap-2 font-sans text-body-sm">
              <span className="text-on-surface-variant">Mode</span>
              <span className="text-on-surface">
                {appointment.mode === "online" ? "Online Video" : "In-person"}
              </span>
            </div>
            <div className="flex justify-between gap-2 font-sans text-body-sm">
              <span className="text-on-surface-variant">Reason</span>
              <span className="text-right text-on-surface">
                {appointment.reason ?? "Not provided"}
              </span>
            </div>
            <Link
              href={`/dashboard/doctor/appointments/${appointment.id}`}
              className="mt-1 rounded-full border border-outline py-2 text-center font-sans text-label-md text-on-surface transition-colors hover:bg-surface-container"
            >
              View Linked Appointment
            </Link>
          </section>

          <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-5 lg:p-6">
            <h2 className="font-display text-title-md text-on-surface">Consultation Actions</h2>
            {next ? (
              <button
                type="button"
                onClick={() => setStatusTarget(next)}
                className="w-full rounded-full bg-deep-teal py-2.5 font-sans text-label-lg text-on-primary transition-colors hover:bg-primary"
              >
                {next.label}
              </button>
            ) : (
              <p className="font-sans text-body-sm text-on-surface-variant">
                No further status transitions are available for this appointment.
              </p>
            )}
            {canStartMeeting ? (
              <button
                type="button"
                onClick={() => setMeetingOpen(true)}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-outline py-2.5 font-sans text-label-lg text-on-surface transition-colors hover:bg-surface-container"
              >
                <Video className="h-4 w-4" aria-hidden="true" />
                Start Online Meeting
              </button>
            ) : null}
            <p className="font-sans text-body-sm text-on-surface-variant">
              Online meetings use server-issued Daily room URLs and tokens. If Daily is not
              configured, an unavailable message will be shown.
            </p>
          </section>
        </aside>
      </div>

      <ConfirmDialog
        open={Boolean(statusTarget)}
        onOpenChange={(open) => {
          if (!open) setStatusTarget(null);
        }}
        title={statusTarget?.label ?? "Update appointment"}
        description={
          statusTarget
            ? `Update ${appointment.bookingReference} to "${getAppointmentStatusLabel(
                statusTarget.status,
              )}"?`
            : ""
        }
        confirmLabel={statusTarget?.label ?? "Confirm"}
        isPending={statusMutation.isPending}
        onConfirm={() => {
          if (!statusTarget) return;
          statusMutation.mutate(statusTarget.status);
        }}
      />

      <ConfirmDialog
        open={finalizeOpen}
        onOpenChange={setFinalizeOpen}
        title="Finalize prescription?"
        description="Once finalized, the prescription becomes read-only. Any later correction must be recorded as an amendment with a reason."
        confirmLabel="Finalize"
        isPending={finalizeMutation.isPending}
        onConfirm={() => finalizeMutation.mutate()}
      />

      <Dialog open={amendOpen} onOpenChange={setAmendOpen}>
        <DialogContent className="max-h-[85vh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Amend Finalized Prescription</DialogTitle>
            <DialogDescription>
              The previous version is preserved in the amendment history with your authorship and
              timestamp.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAmendSubmit} className="flex flex-col gap-4" noValidate>
            <FormField id="amend-reason" label="Reason for amendment" required>
              <textarea
                id="amend-reason"
                rows={3}
                value={amendReason}
                onChange={(event) => setAmendReason(event.target.value)}
                placeholder="e.g. Corrected dosage after follow-up call"
                className="rounded-xl border border-outline bg-background p-3 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </FormField>
            {amendError ? (
              <p role="alert" className="font-sans text-body-sm text-error">
                {amendError}
              </p>
            ) : null}
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setAmendOpen(false)}
                disabled={amendMutation.isPending}
                className="rounded-full border border-outline px-4 py-2 font-sans text-label-md text-on-surface disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={amendMutation.isPending}
                className="rounded-full bg-deep-teal px-4 py-2 font-sans text-label-md text-on-primary disabled:opacity-60"
              >
                {amendMutation.isPending ? "Recording…" : "Record Amendment"}
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={printOpen} onOpenChange={setPrintOpen}>
        <DialogContent className="max-h-[90vh] max-w-4xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Prescription Print View</DialogTitle>
            <DialogDescription>
              Print-ready prescription generated from the persisted finalized record.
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

      {meetingOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-midnight-navy/50 p-4 backdrop-blur-sm">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Start online consultation meeting"
            className="flex w-full max-w-md flex-col gap-4 rounded-2xl border border-outline bg-surface p-5"
          >
            <h2 className="font-display text-title-lg text-on-surface">Start Online Meeting</h2>
            <p className="font-sans text-body-md text-on-surface-variant">
              Start the secure Daily video room for {appointment.bookingReference}? The server
              issues a private room URL and meeting token.
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setMeetingOpen(false)}
                disabled={meetingMutation.isPending}
                className="rounded-full border border-outline px-4 py-2 font-sans text-label-md text-on-surface disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => meetingMutation.mutate()}
                disabled={meetingMutation.isPending}
                className="rounded-full bg-deep-teal px-4 py-2 font-sans text-label-md text-on-primary disabled:opacity-60"
              >
                {meetingMutation.isPending ? "Starting…" : "Start Meeting"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
