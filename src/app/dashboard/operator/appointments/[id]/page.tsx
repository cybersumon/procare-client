"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, CalendarClock, Clock, MapPin, Stethoscope, Video } from "lucide-react";

import { PatientStatusPill, appointmentTone, paymentTone } from "@/components/patient/patient-ui";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { operatorFacilitiesApi } from "@/lib/api/facilities";
import { operatorApi } from "@/lib/api/operator";
import { useAuth } from "@/lib/auth/session";
import {
  formatDhakaDateTime,
  formatLocalDate,
  formatSlotTime,
  getAppointmentStatusLabel,
  getPaymentStatusLabel,
} from "@/lib/booking";
import { formatCurrency } from "@/lib/utils";

export default function OperatorAppointmentDetailsPage() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const appointmentId = params.id;
  const facilityIdParam = searchParams.get("facilityId") ?? "";
  const { user } = useAuth();

  const facilitiesQuery = useQuery({
    queryKey: ["operator-facilities"],
    queryFn: () => operatorFacilitiesApi.list(),
    enabled: user?.role === "operator",
  });

  const facilities = useMemo(() => facilitiesQuery.data?.data ?? [], [facilitiesQuery.data]);
  const facilityId = facilityIdParam || facilities[0]?.id || "";

  const appointmentQuery = useQuery({
    queryKey: ["operator-appointment", facilityId, appointmentId],
    queryFn: () => operatorApi.appointment(facilityId, appointmentId),
    enabled: Boolean(facilityId) && Boolean(appointmentId),
    retry: false,
  });

  if (user && user.role !== "operator") {
    return <ErrorState message="This page is available to facility operators only." />;
  }

  if (facilitiesQuery.isLoading || appointmentQuery.isLoading) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-32 w-full rounded-xl" />
        <Skeleton className="h-48 w-full rounded-xl" />
      </div>
    );
  }

  if (facilities.length === 0) {
    return (
      <EmptyState
        title="No assigned facilities"
        description="Appointment details require an active facility assignment."
      />
    );
  }

  if (appointmentQuery.isError || !appointmentQuery.data?.data) {
    return (
      <div className="flex flex-col gap-4">
        <Link
          href="/dashboard/operator/appointments"
          className="inline-flex w-fit items-center gap-1.5 font-sans text-label-md text-deep-teal hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Appointments
        </Link>
        <ErrorState
          message={getApiErrorMessage(appointmentQuery.error)}
          onRetry={() => void appointmentQuery.refetch()}
        />
      </div>
    );
  }

  const appointment = appointmentQuery.data.data;
  const facility = facilities.find((item) => item.id === facilityId);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <Link
            href="/dashboard/operator/appointments"
            className="inline-flex items-center gap-1.5 font-sans text-label-md text-deep-teal hover:text-primary"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Appointments
          </Link>
          <span className="font-sans text-label-md uppercase tracking-wider tabular-nums text-primary">
            Appointment #{appointment.bookingReference}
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
            label={
              appointment.paymentStatus
                ? getPaymentStatusLabel(appointment.paymentStatus)
                : "No payment record"
            }
            tone={paymentTone(appointment.paymentStatus)}
          />
        </div>
      </div>

      <div className="flex items-start gap-2 rounded-xl border border-mint-accent bg-soft-mint px-4 py-3">
        <span className="font-sans text-body-sm text-deep-teal">
          Operational view only: Confidential clinical notes, prescriptions, and patient medical
          records are restricted to the treating doctor and patient.
        </span>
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
                    {facility?.name ?? appointment.clinic}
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
                  Facility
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
            <h2 className="font-display text-title-lg text-on-surface">Appointment Status Timeline</h2>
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
                    Cancelled
                    {appointment.cancellationReason ? `: ${appointment.cancellationReason}` : ""}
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
            <h2 className="font-display text-title-lg text-on-surface">Doctor &amp; Payment</h2>
            <div className="flex flex-col gap-0.5 rounded-lg bg-background p-4">
              <span className="font-sans text-body-sm text-on-surface-variant">Treating Doctor</span>
              <span className="font-display text-title-md text-on-surface">
                {appointment.doctorName}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-background p-4">
              <span className="font-sans text-body-sm text-on-surface-variant">Consultation Fee</span>
              <span className="font-display text-title-md tabular-nums text-deep-teal">
                {formatCurrency(appointment.fee)}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-background p-4">
              <span className="font-sans text-body-sm text-on-surface-variant">Payment Status</span>
              <PatientStatusPill
                label={
                  appointment.paymentStatus
                    ? getPaymentStatusLabel(appointment.paymentStatus)
                    : "No record"
                }
                tone={paymentTone(appointment.paymentStatus)}
              />
            </div>
            <p className="font-sans text-body-sm text-on-surface-variant">
              Payment verification is managed exclusively by SSLCommerz webhooks and platform
              administrators. Operators cannot modify appointment or payment status.
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}
