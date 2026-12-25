"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, CalendarClock, Clock, MapPin, Stethoscope, Video } from "lucide-react";

import { PatientStatusPill, appointmentTone } from "@/components/patient/patient-ui";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { adminAppointmentsApi, adminTransactionsApi, adminUsersApi } from "@/lib/api/admin";
import { adminFacilitiesApi } from "@/lib/api/facilities";
import { useAuth } from "@/lib/auth/session";
import { adminAppointmentStatusLabel, consultationModeLabel, paymentStatusLabel } from "@/lib/admin";
import {
  formatDhakaDateTime,
  formatLocalDate,
  formatSlotTime,
} from "@/lib/booking";
import { formatCurrency } from "@/lib/utils";

export default function AdminAppointmentDetailsPage() {
  const params = useParams<{ id: string }>();
  const appointmentId = params.id;
  const { user } = useAuth();

  // Single appointment endpoint নেই — list থেকে resolve করি (limit 50)।
  const appointmentsQuery = useQuery({
    queryKey: ["admin-appointment-detail", appointmentId],
    queryFn: async () => {
      const response = await adminAppointmentsApi.list({ limit: 50 });
      return response.data.find((item) => item.id === appointmentId) ?? null;
    },
    enabled: Boolean(appointmentId) && user?.role === "admin",
    retry: false,
  });

  const appointment = appointmentsQuery.data ?? null;

  const patientQuery = useQuery({
    queryKey: ["admin-appointment-patient", appointment?.patientId],
    queryFn: () => adminUsersApi.get(appointment!.patientId),
    enabled: Boolean(appointment?.patientId) && user?.role === "admin",
    retry: false,
  });

  const facilitiesQuery = useQuery({
    queryKey: ["admin-facilities-for-appointment-detail"],
    queryFn: () => adminFacilitiesApi.list({ limit: 50 }),
    enabled: user?.role === "admin",
    retry: false,
  });

  const transactionsQuery = useQuery({
    queryKey: ["admin-transactions-for-appointment-detail", appointment?.bookingReference],
    queryFn: () => adminTransactionsApi.list({ limit: 50 }),
    enabled: Boolean(appointment?.bookingReference) && user?.role === "admin",
    retry: false,
  });

  const facility = useMemo(() => {
    if (!appointment?.facilityId) return null;
    return (
      (facilitiesQuery.data?.data ?? []).find((item) => item.id === appointment.facilityId) ?? null
    );
  }, [facilitiesQuery.data, appointment]);

  const transaction = useMemo(() => {
    if (!appointment) return null;
    return (
      (transactionsQuery.data?.data ?? []).find(
        (item) => item.bookingReference === appointment.bookingReference,
      ) ?? null
    );
  }, [transactionsQuery.data, appointment]);

  if (user && user.role !== "admin") {
    return <ErrorState message="This page is available to administrators only." />;
  }

  if (appointmentsQuery.isLoading) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-32 w-full rounded-xl" />
        <Skeleton className="h-48 w-full rounded-xl" />
      </div>
    );
  }

  if (appointmentsQuery.isError) {
    return (
      <div className="flex flex-col gap-4">
        <Link
          href="/dashboard/admin/appointments"
          className="inline-flex w-fit items-center gap-1.5 font-sans text-label-md text-deep-teal hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Appointments
        </Link>
        <ErrorState
          message={getApiErrorMessage(appointmentsQuery.error)}
          onRetry={() => void appointmentsQuery.refetch()}
        />
      </div>
    );
  }

  if (!appointment) {
    return (
      <div className="flex flex-col gap-4">
        <Link
          href="/dashboard/admin/appointments"
          className="inline-flex w-fit items-center gap-1.5 font-sans text-label-md text-deep-teal hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Appointments
        </Link>
        <EmptyState
          title="Appointment not found"
          description="This appointment is not in the most recent records."
        />
      </div>
    );
  }

  const patient = patientQuery.data?.data;
  const paymentStatus = transaction?.paymentStatus ?? null;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <Link
            href="/dashboard/admin/appointments"
            className="inline-flex w-fit items-center gap-1.5 font-sans text-label-md text-deep-teal hover:text-primary"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Appointments
          </Link>
          <span className="font-sans text-label-md uppercase tracking-wider tabular-nums text-primary">
            Booking {appointment.bookingReference}
          </span>
          <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
            Appointment Details
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <PatientStatusPill
            label={adminAppointmentStatusLabel(appointment.status)}
            tone={appointmentTone(appointment.status)}
          />
          <PatientStatusPill
            label={paymentStatusLabel(paymentStatus)}
            tone={
              paymentStatus === "paid"
                ? "success"
                : paymentStatus === "failed" || paymentStatus === "cancelled"
                  ? "danger"
                  : "muted"
            }
          />
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-8">
          <section className="flex flex-col gap-4 rounded-xl border border-outline bg-surface p-5 lg:p-6">
            <h2 className="font-display text-title-lg text-on-surface">Schedule &amp; Consultation</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-0.5 rounded-lg bg-background p-4">
                <span className="flex items-center gap-1.5 font-sans text-label-md text-on-surface-variant">
                  <CalendarClock className="h-4 w-4" aria-hidden="true" />
                  Scheduled Date
                </span>
                <span className="font-display text-title-md tabular-nums text-on-surface">
                  {formatLocalDate(appointment.localDate, { weekday: true, year: true })}
                </span>
              </div>
              <div className="flex flex-col gap-0.5 rounded-lg bg-background p-4">
                <span className="flex items-center gap-1.5 font-sans text-label-md text-on-surface-variant">
                  <Clock className="h-4 w-4" aria-hidden="true" />
                  Time Slot
                </span>
                <span className="font-display text-title-md tabular-nums text-on-surface">
                  {formatSlotTime(appointment.start)} – {formatSlotTime(appointment.end)}
                </span>
              </div>
              <div className="flex flex-col gap-0.5 rounded-lg bg-background p-4">
                <span className="flex items-center gap-1.5 font-sans text-label-md text-on-surface-variant">
                  {appointment.mode === "online" ? (
                    <Video className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Stethoscope className="h-4 w-4" aria-hidden="true" />
                  )}
                  Consultation Mode
                </span>
                <span className="font-display text-title-md text-on-surface">
                  {consultationModeLabel(appointment.mode)}
                </span>
              </div>
              <div className="flex flex-col gap-0.5 rounded-lg bg-background p-4">
                <span className="font-sans text-label-md text-on-surface-variant">
                  Consultation Fee
                </span>
                <span className="font-display text-title-md tabular-nums text-deep-teal">
                  {formatCurrency(appointment.fee)}
                </span>
              </div>
            </div>
          </section>

          <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-5 lg:p-6">
            <h2 className="font-display text-title-lg text-on-surface">Status History</h2>
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-background px-4 py-3">
                <span className="font-sans text-label-lg text-on-surface">Booking created</span>
                <span className="font-sans text-body-sm tabular-nums text-on-surface-variant">
                  {formatDhakaDateTime(appointment.createdAt)}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-background px-4 py-3">
                <span className="font-sans text-label-lg text-on-surface">
                  Current status: {adminAppointmentStatusLabel(appointment.status)}
                </span>
                <span className="font-sans text-body-sm tabular-nums text-on-surface-variant">
                  {appointment.holdExpiresAt
                    ? `Hold expires ${formatDhakaDateTime(appointment.holdExpiresAt)}`
                    : "No active hold"}
                </span>
              </div>
              {appointment.cancelledAt ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-background px-4 py-3">
                  <span className="font-sans text-label-lg text-error">Cancelled</span>
                  <span className="font-sans text-body-sm tabular-nums text-on-surface-variant">
                    {formatDhakaDateTime(appointment.cancelledAt)}
                  </span>
                </div>
              ) : null}
            </div>
            <p className="font-sans text-body-sm text-on-surface-variant">
              Appointment status transitions are performed by the assigned doctor and verified
              payment webhooks. Administrators have no status mutation endpoint.
            </p>
          </section>
        </div>

        <aside className="flex min-w-0 flex-col gap-6 lg:col-span-4">
          <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-5 lg:p-6">
            <h2 className="font-display text-title-lg text-on-surface">Patient</h2>
            {patientQuery.isLoading ? (
              <Skeleton className="h-20 w-full rounded-lg" />
            ) : patientQuery.isError ? (
              <p className="font-sans text-body-sm text-on-surface-variant">
                {getApiErrorMessage(patientQuery.error)}
              </p>
            ) : patient ? (
              <>
                <div className="flex flex-col gap-0.5 rounded-lg bg-background p-4">
                  <span className="font-sans text-body-sm text-on-surface-variant">Name</span>
                  <span className="font-sans text-label-lg text-on-surface">{patient.name}</span>
                </div>
                <div className="flex flex-col gap-0.5 rounded-lg bg-background p-4">
                  <span className="font-sans text-body-sm text-on-surface-variant">Email</span>
                  <span className="break-all font-sans text-body-sm text-on-surface">
                    {patient.email}
                  </span>
                </div>
                <Link
                  href={`/dashboard/admin/patients/${patient.id}`}
                  className="inline-flex w-fit rounded-full border border-outline px-4 py-1.5 font-sans text-label-md text-on-surface transition-colors hover:bg-surface-container"
                >
                  Open Patient Profile
                </Link>
              </>
            ) : null}
          </section>

          <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-5 lg:p-6">
            <h2 className="font-display text-title-lg text-on-surface">Doctor &amp; Facility</h2>
            <div className="flex flex-col gap-0.5 rounded-lg bg-background p-4">
              <span className="font-sans text-body-sm text-on-surface-variant">Doctor</span>
              <span className="font-sans text-label-lg text-on-surface">
                {appointment.doctorName}
              </span>
            </div>
            <div className="flex flex-col gap-0.5 rounded-lg bg-background p-4">
              <span className="flex items-center gap-1.5 font-sans text-body-sm text-on-surface-variant">
                <MapPin className="h-4 w-4" aria-hidden="true" />
                Facility
              </span>
              <span className="font-sans text-label-lg text-on-surface">
                {facility?.name ?? appointment.clinic}
              </span>
              {facility ? (
                <span className="font-sans text-body-sm text-on-surface-variant">
                  {facility.address}, {facility.city}
                </span>
              ) : null}
            </div>
            {facility ? (
              <Link
                href={`/dashboard/admin/facilities/${facility.id}`}
                className="inline-flex w-fit rounded-full border border-outline px-4 py-1.5 font-sans text-label-md text-on-surface transition-colors hover:bg-surface-container"
              >
                Open Facility
              </Link>
            ) : null}
          </section>

          <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-5 lg:p-6">
            <h2 className="font-display text-title-lg text-on-surface">Payment</h2>
            {transactionsQuery.isLoading ? (
              <Skeleton className="h-20 w-full rounded-lg" />
            ) : transaction ? (
              <>
                <div className="flex items-center justify-between gap-2 rounded-lg bg-background p-4">
                  <span className="font-sans text-body-sm text-on-surface-variant">
                    SSLCommerz Status
                  </span>
                  <PatientStatusPill
                    label={paymentStatusLabel(transaction.paymentStatus)}
                    tone={
                      transaction.paymentStatus === "paid"
                        ? "success"
                        : transaction.paymentStatus === "failed" ||
                            transaction.paymentStatus === "cancelled"
                          ? "danger"
                          : "muted"
                    }
                  />
                </div>
                <div className="flex flex-col gap-0.5 rounded-lg bg-background p-4">
                  <span className="font-sans text-body-sm text-on-surface-variant">
                    Transaction ID
                  </span>
                  <span className="break-all font-sans text-body-sm tabular-nums text-on-surface">
                    {transaction.tranId ?? "—"}
                  </span>
                </div>
                <Link
                  href={`/dashboard/admin/payments/${transaction.id}`}
                  className="inline-flex w-fit rounded-full bg-deep-teal px-4 py-1.5 font-sans text-label-md text-on-primary transition-colors hover:bg-primary"
                >
                  Inspect Transaction
                </Link>
              </>
            ) : (
              <p className="font-sans text-body-sm text-on-surface-variant">
                No payment transaction record found for this booking.
              </p>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
