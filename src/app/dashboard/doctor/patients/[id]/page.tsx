"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ShieldCheck } from "lucide-react";

import { SharedMedicalDocuments } from "@/components/clinical/shared-medical-documents";
import { PatientStatusPill, appointmentTone } from "@/components/patient/patient-ui";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { doctorApi } from "@/lib/api/doctor";
import {
  formatDhakaDateTime,
  formatLocalDate,
  formatSlotTime,
  getAppointmentStatusLabel,
} from "@/lib/booking";

export default function DoctorPatientDetailsPage() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const patientId = params.id;
  const appointmentId = searchParams.get("appointmentId") ?? "";

  const queueQuery = useQuery({
    queryKey: ["doctor-queue", "patient-details"],
    queryFn: () => doctorApi.queue({ limit: 50 }),
  });

  const appointments = useMemo(
    () => (queueQuery.data?.data ?? []).filter((item) => item.patientId === patientId),
    [queueQuery.data, patientId],
  );

  // Active appointment context — history endpoint শুধু confirmed/in_progress appointment-এ কাজ করে।
  const activeAppointment = useMemo(() => {
    const byId = appointmentId ? appointments.find((item) => item.id === appointmentId) : undefined;
    if (byId && ["confirmed", "in_progress"].includes(byId.status)) return byId;
    return appointments.find((item) => ["confirmed", "in_progress"].includes(item.status)) ?? null;
  }, [appointments, appointmentId]);

  const historyQuery = useQuery({
    queryKey: ["doctor-patient-history", patientId, activeAppointment?.id],
    queryFn: () => doctorApi.patientHistory(patientId, activeAppointment!.id, { limit: 20 }),
    enabled: Boolean(activeAppointment?.id),
    retry: false,
  });

  const upcoming = useMemo(
    () =>
      appointments
        .filter((item) => ["pending", "confirmed", "in_progress"].includes(item.status))
        .sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime())[0] ?? null,
    [appointments],
  );

  const history = historyQuery.data?.data ?? [];
  const medicalProfile = historyQuery.data?.medicalProfile ?? null;

  if (queueQuery.isLoading) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-32 w-full rounded-xl" />
        <Skeleton className="h-48 w-full rounded-xl" />
      </div>
    );
  }

  if (queueQuery.isError) {
    return (
      <ErrorState
        message={getApiErrorMessage(queueQuery.error)}
        onRetry={() => void queueQuery.refetch()}
      />
    );
  }

  if (appointments.length === 0) {
    return (
      <div className="flex flex-col gap-4">
        <Link
          href="/dashboard/doctor/patients"
          className="inline-flex w-fit items-center gap-1.5 font-sans text-label-md text-deep-teal hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Patients
        </Link>
        <EmptyState
          title="Patient not authorized"
          description="This patient has no appointments assigned to your account."
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <Link
          href="/dashboard/doctor/patients"
          className="inline-flex w-fit items-center gap-1.5 font-sans text-label-md text-deep-teal hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Patients
        </Link>
        <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
          Patient Details
        </h1>
      </div>

      <div className="flex items-center gap-2 rounded-xl border border-mint-accent bg-soft-mint px-4 py-2.5">
        <ShieldCheck className="h-4 w-4 shrink-0 text-deep-teal" aria-hidden="true" />
        <span className="font-sans text-body-sm text-deep-teal">
          Authorized Appointment Access — only records tied to your assigned appointments.
        </span>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left column */}
        <section className="flex min-w-0 flex-col gap-6 lg:col-span-4">
          <div className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-title-md text-on-surface">Patient Profile</h2>
              <span className="font-sans text-label-md tabular-nums text-on-surface-variant">
                {patientId.slice(-6)}
              </span>
            </div>
            <div className="flex justify-between gap-2 font-sans text-body-sm">
              <span className="text-on-surface-variant">Patient ID</span>
              <span className="break-all text-right tabular-nums text-on-surface">{patientId}</span>
            </div>
            <div className="flex justify-between gap-2 font-sans text-body-sm">
              <span className="text-on-surface-variant">Authorized Visits</span>
              <span className="tabular-nums text-on-surface">{appointments.length}</span>
            </div>
            <div className="flex justify-between gap-2 font-sans text-body-sm">
              <span className="text-on-surface-variant">Primary Facility</span>
              <span className="text-right text-on-surface">{appointments[0]?.clinic ?? "—"}</span>
            </div>
            <p className="font-sans text-body-sm text-on-surface-variant">
              Patient name, age, gender and phone are not exposed by the doctor appointment API.
            </p>
          </div>

          {upcoming ? (
            <div className="flex flex-col gap-1.5 rounded-xl border border-mint-accent bg-soft-mint p-5">
              <span className="font-sans text-label-md text-deep-teal">Upcoming Appointment</span>
              <span className="font-display text-title-md tabular-nums text-on-surface">
                {formatLocalDate(upcoming.localDate, { weekday: true, year: true })} •{" "}
                {formatSlotTime(upcoming.start)}
              </span>
              <span className="font-sans text-body-sm text-on-surface-variant">
                {upcoming.clinic} • {upcoming.bookingReference}
              </span>
              <Link
                href={`/dashboard/doctor/appointments/${upcoming.id}`}
                className="mt-2 rounded-full bg-deep-teal py-2 text-center font-sans text-label-md text-on-primary transition-colors hover:bg-primary"
              >
                Open Appointment
              </Link>
            </div>
          ) : null}

          {medicalProfile ? (
            <div className="flex flex-col gap-2 rounded-xl border border-outline bg-surface p-5">
              <h2 className="font-display text-title-md text-on-surface">Shared Medical Profile</h2>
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
        </section>

        {/* Right column */}
        <section className="flex min-w-0 flex-col gap-6 lg:col-span-8">
          {/* Appointment history */}
          <div className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-5">
            <h2 className="font-display text-title-md text-on-surface">Appointment History</h2>
            <div className="flex flex-col gap-2">
              {appointments
                .slice()
                .sort((a, b) => new Date(b.startAt).getTime() - new Date(a.startAt).getTime())
                .map((appointment) => (
                  <div
                    key={appointment.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-outline bg-background p-4"
                  >
                    <div className="flex min-w-0 flex-col">
                      <span className="font-sans text-label-md tabular-nums text-deep-teal">
                        {appointment.bookingReference} •{" "}
                        {formatLocalDate(appointment.localDate, { weekday: true, year: true })}
                      </span>
                      <span className="font-display text-title-md text-on-surface">
                        {appointment.clinic}
                      </span>
                      <span className="font-sans text-body-sm text-on-surface-variant">
                        {formatSlotTime(appointment.start)} •{" "}
                        {appointment.mode === "online" ? "Online" : "In-person"}
                        {appointment.reason ? ` • ${appointment.reason}` : ""}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <PatientStatusPill
                        label={getAppointmentStatusLabel(appointment.status)}
                        tone={appointmentTone(appointment.status)}
                      />
                      <Link
                        href={`/dashboard/doctor/appointments/${appointment.id}`}
                        className="whitespace-nowrap rounded-full border border-outline bg-surface px-4 py-1.5 font-sans text-label-md text-deep-teal"
                      >
                        View Appointment
                      </Link>
                    </div>
                  </div>
                ))}
            </div>
          </div>

          {/* Shared medical documents — patient-এর explicit share করা ফাইল */}
          {activeAppointment ? (
            <SharedMedicalDocuments patientId={patientId} appointmentId={activeAppointment.id} />
          ) : null}

          {/* Consultation history */}
          <div className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-5">
            <h2 className="font-display text-title-md text-on-surface">
              Authorized Visit &amp; Consultation History
            </h2>
            {!activeAppointment ? (
              <p className="font-sans text-body-sm text-on-surface-variant">
                Consultation history requires an active confirmed or in-progress appointment for this
                patient.
              </p>
            ) : historyQuery.isLoading ? (
              <Skeleton className="h-24 w-full" />
            ) : historyQuery.isError ? (
              <p className="font-sans text-body-sm text-on-surface-variant">
                {getApiErrorMessage(historyQuery.error)}
              </p>
            ) : history.length === 0 ? (
              <EmptyState
                title="No shared history"
                description="No prior consultations have been shared for this active appointment."
              />
            ) : (
              <div className="flex flex-col gap-2">
                {history.map((item) => (
                  <div
                    key={item.consultationId}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-outline bg-background p-4"
                  >
                    <div className="flex min-w-0 flex-col">
                      <span className="font-sans text-label-md tabular-nums text-deep-teal">
                        {formatDhakaDateTime(item.date)} • {item.clinic}
                      </span>
                      <span className="font-display text-title-md text-on-surface">
                        {item.doctorName}
                      </span>
                      {item.symptoms.length > 0 ? (
                        <span className="font-sans text-body-sm text-on-surface-variant">
                          Symptoms: {item.symptoms.join(", ")}
                        </span>
                      ) : null}
                      {item.notes ? (
                        <span className="font-sans text-body-sm text-on-surface">{item.notes}</span>
                      ) : null}
                      {item.prescriptions.length > 0 ? (
                        <span className="font-sans text-body-sm text-on-surface-variant">
                          Prescriptions:{" "}
                          {item.prescriptions
                            .map((rx) => `${rx.name} (${rx.instructions})`)
                            .join("; ")}
                        </span>
                      ) : null}
                    </div>
                    <Link
                      href={`/dashboard/doctor/consultations/${item.appointmentId}`}
                      className="whitespace-nowrap rounded-full border border-outline bg-surface px-4 py-1.5 font-sans text-label-md text-on-surface"
                    >
                      View Note
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
