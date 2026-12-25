"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { ArrowLeft, CalendarClock, Clock, MapPin, Stethoscope, Video } from "lucide-react";

import { PatientStatusPill, appointmentTone } from "@/components/patient/patient-ui";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { appointmentsApi } from "@/lib/api/appointments";
import { doctorApi } from "@/lib/api/doctor";
import { facilitiesApi } from "@/lib/api/facilities";
import {
  formatDhakaDateTime,
  formatLocalDate,
  formatSlotTime,
  getAppointmentStatusLabel,
} from "@/lib/booking";
import { nextDoctorStatus } from "@/lib/doctor";
import { formatCurrency } from "@/lib/utils";

export default function DoctorAppointmentDetailsPage() {
  const params = useParams<{ id: string }>();
  const appointmentId = params.id;
  const queryClient = useQueryClient();
  const [statusTarget, setStatusTarget] = useState<{
    status: "in_progress" | "completed";
    label: string;
  } | null>(null);

  const appointmentQuery = useQuery({
    queryKey: ["doctor-appointment", appointmentId],
    queryFn: () => appointmentsApi.get(appointmentId),
    enabled: Boolean(appointmentId),
  });

  const appointment = appointmentQuery.data?.data;

  const facilityQuery = useQuery({
    queryKey: ["facility-for-appointment", appointment?.facilityId],
    queryFn: () => facilitiesApi.get(appointment!.facilityId as string),
    enabled: Boolean(appointment?.facilityId),
    retry: false,
  });

  const statusMutation = useMutation({
    mutationFn: (status: "in_progress" | "completed") =>
      doctorApi.updateAppointmentStatus(appointmentId, { status }),
    onSuccess: () => {
      toast.success("Appointment status updated.");
      setStatusTarget(null);
      void queryClient.invalidateQueries({ queryKey: ["doctor-appointment", appointmentId] });
      void queryClient.invalidateQueries({ queryKey: ["doctor-queue"] });
      void queryClient.invalidateQueries({ queryKey: ["doctor-analytics"] });
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  });

  if (appointmentQuery.isLoading) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-32 w-full rounded-xl" />
        <Skeleton className="h-48 w-full rounded-xl" />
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

  const facility = facilityQuery.data?.data;
  const next = nextDoctorStatus(appointment.status);
  const canOpenConsultation = ["in_progress", "completed"].includes(appointment.status);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <Link
            href="/dashboard/doctor/appointments"
            className="inline-flex items-center gap-1.5 font-sans text-label-md text-deep-teal hover:text-primary"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Appointments
          </Link>
          <span className="font-sans text-label-md uppercase tracking-wider tabular-nums text-primary">
            Appointment Reference • {appointment.bookingReference}
          </span>
          <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
            Appointment Details
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <PatientStatusPill
            label={getAppointmentStatusLabel(appointment.status)}
            tone={appointmentTone(appointment.status)}
          />
          <PatientStatusPill
            label={`Payment: ${appointment.status === "pending" ? "Pending" : "Verified by platform"}`}
            tone={appointment.status === "pending" ? "muted" : "success"}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left column */}
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-8">
          <section className="flex flex-col gap-4 rounded-xl border border-outline bg-surface p-5 lg:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline pb-4">
              <div className="flex items-center gap-3">
                <span className="flex h-14 w-14 items-center justify-center rounded-full border border-mint-accent bg-soft-mint font-display text-title-lg text-deep-teal">
                  {appointment.bookingReference.slice(-2)}
                </span>
                <div className="flex flex-col">
                  <h2 className="font-display text-headline-md text-on-surface">
                    {appointment.bookingReference}
                  </h2>
                  <span className="font-sans text-body-sm text-on-surface-variant">
                    Authorized booking fields only
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1 rounded-lg bg-background p-4">
                <span className="flex items-center gap-1.5 font-sans text-label-md text-on-surface-variant">
                  <CalendarClock className="h-4 w-4" aria-hidden="true" />
                  Date &amp; Time
                </span>
                <span className="font-display text-title-md tabular-nums text-on-surface">
                  {formatLocalDate(appointment.localDate, { weekday: true, year: true })} •{" "}
                  {formatSlotTime(appointment.start)}
                </span>
                <span className="font-sans text-body-sm text-on-surface-variant">
                  {formatSlotTime(appointment.start)} – {formatSlotTime(appointment.end)}
                </span>
              </div>
              <div className="flex flex-col gap-1 rounded-lg bg-background p-4">
                <span className="flex items-center gap-1.5 font-sans text-label-md text-on-surface-variant">
                  <MapPin className="h-4 w-4" aria-hidden="true" />
                  Facility &amp; Chamber
                </span>
                <span className="font-display text-title-md text-on-surface">
                  {facility?.name ?? appointment.clinic}
                </span>
                <span className="font-sans text-body-sm text-on-surface-variant">
                  {facility?.address ?? appointment.clinic}
                </span>
              </div>
              <div className="flex flex-col gap-1 rounded-lg bg-background p-4">
                <span className="flex items-center gap-1.5 font-sans text-label-md text-on-surface-variant">
                  {appointment.mode === "online" ? (
                    <Video className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Stethoscope className="h-4 w-4" aria-hidden="true" />
                  )}
                  Consultation Mode
                </span>
                <span className="font-display text-title-md text-on-surface">
                  {appointment.mode === "online" ? "Online Video" : "In-person Visit"}
                </span>
              </div>
              <div className="flex flex-col gap-1 rounded-lg bg-background p-4">
                <span className="flex items-center gap-1.5 font-sans text-label-md text-on-surface-variant">
                  <Clock className="h-4 w-4" aria-hidden="true" />
                  Patient-Provided Reason
                </span>
                <span className="font-sans text-body-md text-on-surface">
                  {appointment.reason ?? "No reason provided"}
                </span>
              </div>
            </div>
          </section>

          <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-5 lg:p-6">
            <h2 className="font-display text-title-lg text-on-surface">Appointment Timeline</h2>
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-background px-4 py-3">
                <span className="font-sans text-label-lg text-on-surface">
                  Booking Created &amp; Slot Reserved
                </span>
                <span className="font-sans text-body-sm tabular-nums text-on-surface-variant">
                  {formatDhakaDateTime(appointment.createdAt)}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-background px-4 py-3">
                <span className="font-sans text-label-lg text-on-surface">
                  Current Status: {getAppointmentStatusLabel(appointment.status)}
                </span>
                <span className="font-sans text-body-sm tabular-nums text-on-surface-variant">
                  Updated {formatDhakaDateTime(appointment.updatedAt)}
                </span>
              </div>
              {appointment.cancelledAt ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-background px-4 py-3">
                  <span className="font-sans text-label-lg text-error">
                    Cancelled{appointment.cancellationReason ? `: ${appointment.cancellationReason}` : ""}
                  </span>
                  <span className="font-sans text-body-sm tabular-nums text-on-surface-variant">
                    {formatDhakaDateTime(appointment.cancelledAt)}
                  </span>
                </div>
              ) : null}
            </div>
          </section>
        </div>

        {/* Right column */}
        <aside className="flex min-w-0 flex-col gap-6 lg:col-span-4">
          <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-5 lg:p-6">
            <h2 className="font-display text-title-lg text-on-surface">Permitted Actions</h2>
            <div className="flex items-center justify-between rounded-lg bg-background p-4">
              <span className="font-sans text-body-sm text-on-surface-variant">Consultation Fee</span>
              <span className="font-display text-title-md tabular-nums text-deep-teal">
                {formatCurrency(appointment.fee)}
              </span>
            </div>

            {canOpenConsultation ? (
              <Link
                href={`/dashboard/doctor/consultations/${appointment.id}`}
                className="w-full rounded-full bg-deep-teal py-2.5 text-center font-sans text-label-lg text-on-primary transition-colors hover:bg-primary"
              >
                Open Consultation Notes
              </Link>
            ) : null}

            {next ? (
              <button
                type="button"
                onClick={() => setStatusTarget(next)}
                className="w-full rounded-full border border-outline py-2.5 font-sans text-label-lg text-on-surface transition-colors hover:bg-surface-container"
              >
                {next.label}
              </button>
            ) : null}

            <p className="font-sans text-body-sm text-on-surface-variant">
              Payment verification is managed exclusively by SSLCommerz webhooks and platform
              administrators. Only the assigned doctor can progress Confirmed → In-Progress →
              Completed.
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
    </div>
  );
}
