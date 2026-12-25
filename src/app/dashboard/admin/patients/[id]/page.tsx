"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { ArrowLeft, ShieldAlert } from "lucide-react";

import { PatientStatusPill, appointmentTone } from "@/components/patient/patient-ui";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { adminAppointmentsApi, adminUsersApi } from "@/lib/api/admin";
import { useAuth } from "@/lib/auth/session";
import { canToggleAccountStatus, nextAccountStatus, resolveAccountStatus } from "@/lib/admin";
import {
  formatDhakaDateTime,
  formatLocalDate,
  formatSlotTime,
  getAppointmentStatusLabel,
} from "@/lib/booking";
import { formatCurrency } from "@/lib/utils";

export default function AdminPatientDetailsPage() {
  const params = useParams<{ id: string }>();
  const patientId = params.id;
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [confirmOpen, setConfirmOpen] = useState(false);

  const patientQuery = useQuery({
    queryKey: ["admin-patient", patientId],
    queryFn: () => adminUsersApi.get(patientId),
    enabled: Boolean(patientId) && user?.role === "admin",
    retry: false,
  });

  // Appointment list server-side paginated; এই patient-এর গুলো filter করি।
  const appointmentsQuery = useQuery({
    queryKey: ["admin-patient-appointments", patientId],
    queryFn: () => adminAppointmentsApi.list({ limit: 50 }),
    enabled: Boolean(patientId) && user?.role === "admin",
    retry: false,
  });

  const statusMutation = useMutation({
    mutationFn: (next: "active" | "suspended") => adminUsersApi.setStatus(patientId, next),
    onSuccess: () => {
      toast.success("Account status updated.");
      setConfirmOpen(false);
      void queryClient.invalidateQueries({ queryKey: ["admin-patient", patientId] });
      void queryClient.invalidateQueries({ queryKey: ["admin-patients"] });
    },
    onError: (error) => {
      setConfirmOpen(false);
      toast.error(getApiErrorMessage(error));
    },
  });

  const patientAppointments = useMemo(
    () =>
      (appointmentsQuery.data?.data ?? [])
        .filter((appointment) => appointment.patientId === patientId)
        .slice(0, 10),
    [appointmentsQuery.data, patientId],
  );

  if (user && user.role !== "admin") {
    return <ErrorState message="This page is available to administrators only." />;
  }

  if (patientQuery.isLoading) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-32 w-full rounded-xl" />
        <Skeleton className="h-48 w-full rounded-xl" />
      </div>
    );
  }

  const patient = patientQuery.data?.data;

  if (patientQuery.isError || !patient) {
    return (
      <div className="flex flex-col gap-4">
        <Link
          href="/dashboard/admin/patients"
          className="inline-flex w-fit items-center gap-1.5 font-sans text-label-md text-deep-teal hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Patients
        </Link>
        <ErrorState
          message={getApiErrorMessage(patientQuery.error)}
          onRetry={() => void patientQuery.refetch()}
        />
      </div>
    );
  }

  // Verify the requested account is actually a patient।
  if (patient.role !== "user") {
    return (
      <div className="flex flex-col gap-4">
        <Link
          href="/dashboard/admin/patients"
          className="inline-flex w-fit items-center gap-1.5 font-sans text-label-md text-deep-teal hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Patients
        </Link>
        <EmptyState
          title="Not a patient account"
          description="This account is not a patient. Open the correct management section instead."
        />
      </div>
    );
  }

  const accountStatus = resolveAccountStatus(patient);
  const canToggle = canToggleAccountStatus(user?.id, patient);
  const nextStatus = nextAccountStatus(patient);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <Link
            href="/dashboard/admin/patients"
            className="inline-flex w-fit items-center gap-1.5 font-sans text-label-md text-deep-teal hover:text-primary"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Patients
          </Link>
          <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
            {patient.name}
          </h1>
          <div className="flex flex-wrap items-center gap-2">
            <PatientStatusPill
              label={accountStatus === "active" ? "Active" : "Suspended"}
              tone={accountStatus === "active" ? "success" : "danger"}
            />
            <PatientStatusPill
              label={patient.emailVerified ? "Email Verified" : "Email Unverified"}
              tone={patient.emailVerified ? "success" : "muted"}
            />
          </div>
        </div>
        {canToggle ? (
          <button
            type="button"
            onClick={() => setConfirmOpen(true)}
            className={`rounded-full border px-5 py-2.5 font-sans text-label-lg transition-colors ${
              nextStatus === "suspended"
                ? "border-error/40 text-error hover:bg-surface-container"
                : "border-outline text-on-surface hover:bg-surface-container"
            }`}
          >
            {nextStatus === "suspended" ? "Suspend Account" : "Reactivate Account"}
          </button>
        ) : null}
      </div>

      <div className="flex items-start gap-2 rounded-xl border border-mint-accent bg-soft-mint px-4 py-3">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-deep-teal" aria-hidden="true" />
        <span className="font-sans text-body-sm text-deep-teal">
          Privacy boundary: Administrative access excludes confidential medical records, clinical
          notes, and prescriptions.
        </span>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <section className="flex min-w-0 flex-col gap-3 rounded-xl border border-outline bg-surface p-5 lg:col-span-5">
          <h2 className="font-display text-title-lg text-on-surface">Account Information</h2>
          <div className="flex flex-col gap-0.5 rounded-lg bg-background p-4">
            <span className="font-sans text-body-sm text-on-surface-variant">Email</span>
            <span className="break-all font-sans text-label-lg text-on-surface">{patient.email}</span>
          </div>
          <div className="flex items-center justify-between gap-2 rounded-lg bg-background p-4">
            <span className="font-sans text-body-sm text-on-surface-variant">Registered</span>
            <span className="font-sans text-body-sm tabular-nums text-on-surface">
              {formatDhakaDateTime(patient.createdAt)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 rounded-lg bg-background p-4">
            <span className="font-sans text-body-sm text-on-surface-variant">Role</span>
            <span className="font-sans text-body-sm text-on-surface">user (Patient)</span>
          </div>
          <div className="flex items-center justify-between gap-2 rounded-lg bg-background p-4">
            <span className="font-sans text-body-sm text-on-surface-variant">Account Status</span>
            <PatientStatusPill
              label={accountStatus === "active" ? "Active" : "Suspended"}
              tone={accountStatus === "active" ? "success" : "danger"}
            />
          </div>
        </section>

        <section className="flex min-w-0 flex-col gap-3 rounded-xl border border-outline bg-surface p-5 lg:col-span-7">
          <h2 className="font-display text-title-lg text-on-surface">
            Authorized Appointment History
          </h2>
          {appointmentsQuery.isLoading ? (
            <Skeleton className="h-32 w-full rounded-lg" />
          ) : appointmentsQuery.isError ? (
            <ErrorState
              message={getApiErrorMessage(appointmentsQuery.error)}
              onRetry={() => void appointmentsQuery.refetch()}
            />
          ) : patientAppointments.length === 0 ? (
            <EmptyState
              title="No appointments found"
              description="This patient has no appointments in the most recent records."
            />
          ) : (
            <div className="flex flex-col gap-2">
              {patientAppointments.map((appointment) => (
                <div
                  key={appointment.id}
                  className="flex flex-col gap-1 rounded-lg bg-background px-4 py-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-sans text-label-md tabular-nums text-primary">
                      {appointment.bookingReference}
                    </span>
                    <PatientStatusPill
                      label={getAppointmentStatusLabel(appointment.status)}
                      tone={appointmentTone(appointment.status)}
                    />
                  </div>
                  <span className="font-sans text-body-sm text-on-surface">
                    {appointment.doctorName} • {appointment.clinic}
                  </span>
                  <span className="font-sans text-body-sm tabular-nums text-on-surface-variant">
                    {formatLocalDate(appointment.localDate, { weekday: true, year: true })} •{" "}
                    {formatSlotTime(appointment.start)} • {formatCurrency(appointment.fee)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={nextStatus === "suspended" ? "Suspend patient account" : "Reactivate patient account"}
        description={
          nextStatus === "suspended"
            ? `${patient.name} will be suspended and all active sessions will be revoked. Active appointments will remain visible for audit.`
            : `${patient.name} will be able to sign in again.`
        }
        confirmLabel={nextStatus === "suspended" ? "Confirm Suspend" : "Reactivate"}
        destructive={nextStatus === "suspended"}
        isPending={statusMutation.isPending}
        onConfirm={() => statusMutation.mutate(nextStatus)}
      />
    </div>
  );
}
