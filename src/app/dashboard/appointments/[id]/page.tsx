"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import {
  ArrowLeft,
  CalendarClock,
  Check,
  Clock,
  CreditCard,
  FileText,
  LifeBuoy,
  XCircle,
} from "lucide-react";

import { ReceiptButton } from "@/components/booking/receipt-button";
import { JoinConsultationButton } from "@/components/patient/join-consultation-button";
import {
  PatientAvatar,
  PatientStatusPill,
  appointmentTone,
  paymentTone,
} from "@/components/patient/patient-ui";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { appointmentsApi, paymentsApi } from "@/lib/api/appointments";
import { doctorsApi } from "@/lib/api/doctors";
import { facilitiesApi } from "@/lib/api/facilities";
import { usersApi } from "@/lib/api/users";
import {
  formatDhakaDateTime,
  formatLocalDate,
  formatSlotTime,
  getAppointmentStatusLabel,
  getPaymentStatusLabel,
} from "@/lib/booking";
import { formatCurrency } from "@/lib/utils";

export default function PatientAppointmentDetailsPage() {
  const params = useParams<{ id: string }>();
  const appointmentId = params.id;
  const queryClient = useQueryClient();
  const [cancelOpen, setCancelOpen] = useState(false);

  const appointmentQuery = useQuery({
    queryKey: ["patient-appointment", appointmentId],
    queryFn: () => appointmentsApi.get(appointmentId),
    enabled: Boolean(appointmentId),
  });

  const appointment = appointmentQuery.data?.data;

  const doctorQuery = useQuery({
    queryKey: ["doctor-profile", appointment?.doctorId],
    queryFn: () => doctorsApi.get(appointment!.doctorId),
    enabled: Boolean(appointment?.doctorId),
  });

  const facilityQuery = useQuery({
    queryKey: ["facility-for-booking", appointment?.facilityId],
    queryFn: () => facilitiesApi.get(appointment!.facilityId as string),
    enabled: Boolean(appointment?.facilityId),
  });

  const paymentsQuery = useQuery({
    queryKey: ["patient-payments", "all"],
    queryFn: () => paymentsApi.me({ limit: 50 }),
  });

  const profileQuery = useQuery({
    queryKey: ["user-profile"],
    queryFn: () => usersApi.profile(),
  });

  const payment = paymentsQuery.data?.data.find(
    (record) => record.appointmentId === appointmentId,
  );

  const cancelMutation = useMutation({
    mutationFn: () => appointmentsApi.cancel(appointmentId),
    onSuccess: () => {
      toast.success("Appointment cancelled.");
      setCancelOpen(false);
      void queryClient.invalidateQueries({ queryKey: ["patient-appointment", appointmentId] });
      void queryClient.invalidateQueries({ queryKey: ["patient-appointments"] });
      void queryClient.invalidateQueries({ queryKey: ["patient-payments"] });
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

  const doctor = doctorQuery.data?.data;
  const facility = facilityQuery.data?.data;
  const patientName = profileQuery.data?.data.name ?? "Patient";
  const patientPhone = profileQuery.data?.data.phone ?? "";
  const isPaid = payment?.paymentStatus === "paid";
  const canCancel = appointment.status === "pending";
  const canReschedule = ["pending", "confirmed"].includes(appointment.status);
  const canRetryPayment =
    appointment.status === "pending" &&
    (!payment || ["failed", "cancelled", "expired"].includes(payment.paymentStatus));

  // Status timeline — শুধু প্রকৃত persisted timestamp/status থেকে।
  const timeline = [
    {
      label: "Slot Reserved",
      detail: formatDhakaDateTime(appointment.createdAt),
      done: true,
      current: false,
    },
    {
      label: "SSLCommerz Verified",
      detail: payment?.validatedAt ? formatDhakaDateTime(payment.validatedAt) : "Not verified",
      done: isPaid,
      current: false,
    },
    {
      label: getAppointmentStatusLabel(appointment.status),
      detail: appointment.status === "confirmed" ? "Backend confirmed" : "Current status",
      done: ["confirmed", "in_progress", "completed"].includes(appointment.status),
      current: appointment.status === "confirmed" || appointment.status === "in_progress",
    },
    {
      label: "Consultation",
      detail: `${formatLocalDate(appointment.localDate, { weekday: true })} ${formatSlotTime(appointment.start)}`,
      done: appointment.status === "completed",
      current: appointment.status === "in_progress",
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <Link
            href="/dashboard/appointments"
            className="inline-flex items-center gap-1.5 font-sans text-label-md text-deep-teal hover:text-primary"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to My Appointments
          </Link>
          <span className="font-sans text-label-md uppercase tracking-wider tabular-nums text-primary">
            Reference • {appointment.bookingReference}
          </span>
          <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
            Appointment Details
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <PatientStatusPill
            label={`Appointment: ${getAppointmentStatusLabel(appointment.status)}`}
            tone={appointmentTone(appointment.status)}
          />
          <PatientStatusPill
            label={`Payment: ${payment ? getPaymentStatusLabel(payment.paymentStatus) : "No record"}`}
            tone={payment ? paymentTone(payment.paymentStatus) : "muted"}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left column */}
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-8">
          <section className="flex flex-col gap-4 rounded-xl border border-outline bg-surface p-5 lg:p-6">
            <div className="flex items-center gap-4 border-b border-outline pb-4">
              <PatientAvatar name={appointment.doctorName} avatarUrl={doctor?.avatarUrl} size="lg" />
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className="font-sans text-label-md text-primary">
                  {doctor?.specialty ?? "Specialist"}
                </span>
                <h2 className="font-display text-headline-md text-on-surface">
                  {appointment.doctorName}
                </h2>
                {doctor?.qualifications ? (
                  <span className="font-sans text-body-md text-on-surface-variant">
                    {doctor.qualifications}
                  </span>
                ) : null}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1 rounded-lg bg-background p-4">
                <span className="font-sans text-label-md text-on-surface-variant">
                  Facility &amp; Chamber
                </span>
                <span className="font-display text-title-md text-on-surface">
                  {facility?.name ?? appointment.clinic}
                </span>
                {facility ? (
                  <span className="font-sans text-body-sm text-on-surface-variant">
                    {facility.address}, {facility.city}
                  </span>
                ) : null}
              </div>
              <div className="flex flex-col gap-1 rounded-lg bg-background p-4">
                <span className="font-sans text-label-md text-on-surface-variant">
                  Date &amp; Time (BST)
                </span>
                <span className="font-display text-title-md tabular-nums text-on-surface">
                  {formatLocalDate(appointment.localDate, { weekday: true, year: true })} •{" "}
                  {formatSlotTime(appointment.start)}
                </span>
                <span className="font-sans text-body-sm text-on-surface-variant">
                  Patient: {patientName}
                  {patientPhone ? ` (${patientPhone})` : ""}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1 rounded-lg bg-background p-4">
                <span className="font-sans text-label-md text-on-surface-variant">
                  Consultation Type
                </span>
                <span className="font-display text-title-md text-on-surface">
                  {appointment.mode === "online" ? "Online consultation" : "In-person visit"}
                </span>
              </div>
              <div className="flex flex-col gap-1 rounded-lg bg-background p-4">
                <span className="font-sans text-label-md text-on-surface-variant">
                  Reason for visit
                </span>
                <span className="font-sans text-body-md text-on-surface">
                  {appointment.reason?.trim() || "Not provided"}
                </span>
              </div>
            </div>
          </section>

          <section className="flex flex-col gap-4 rounded-xl border border-outline bg-surface p-5 lg:p-6">
            <h2 className="font-display text-title-lg text-on-surface">Status Timeline</h2>
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {timeline.map((step) => (
                <div key={step.label} className="flex flex-col gap-1">
                  <span
                    className={`flex h-7 w-7 items-center justify-center rounded-full ${
                      step.current
                        ? "bg-deep-teal text-on-primary"
                        : step.done
                          ? "bg-soft-mint text-deep-teal"
                          : "bg-surface-container text-on-surface-variant"
                    }`}
                  >
                    {step.done ? (
                      <Check className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Clock className="h-4 w-4" aria-hidden="true" />
                    )}
                  </span>
                  <span
                    className={`font-sans text-label-md ${
                      step.current ? "text-deep-teal" : "text-on-surface"
                    }`}
                  >
                    {step.label}
                  </span>
                  <span className="font-sans text-body-sm tabular-nums text-on-surface-variant">
                    {step.detail}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Right column */}
        <aside className="flex flex-col gap-4 rounded-xl border border-outline bg-surface p-5 lg:sticky lg:top-24 lg:col-span-4 lg:p-6">
          <span className="font-sans text-label-md uppercase tracking-wider text-primary">
            Payment &amp; Actions
          </span>

          <div className="flex flex-col gap-2 rounded-lg bg-background p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="font-sans text-body-sm text-on-surface-variant">
                Consultation Fee
              </span>
              <span className="font-display text-headline-md tabular-nums text-deep-teal">
                {formatCurrency(appointment.fee)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-sans text-body-sm text-on-surface-variant">
                Transaction Ref
              </span>
              <span className="break-all text-right font-sans text-label-md tabular-nums text-on-surface">
                {payment?.tranId ?? "—"}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-sans text-body-sm text-on-surface-variant">Gateway</span>
              <span className="font-sans text-label-md text-on-surface">SSLCommerz</span>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            {appointment.mode === "online" &&
            ["confirmed", "in_progress"].includes(appointment.status) ? (
              <JoinConsultationButton
                appointmentId={appointment.id}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-deep-teal px-5 py-3 font-sans text-label-lg text-on-primary transition-colors hover:bg-primary disabled:cursor-not-allowed disabled:opacity-70"
              />
            ) : null}
            {isPaid ? (
              <ReceiptButton
                appointmentId={appointment.id}
                label="View Payment Receipt"
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-deep-teal px-5 py-3 font-sans text-label-lg text-on-primary transition-colors hover:bg-primary disabled:opacity-70"
              />
            ) : null}
            {canRetryPayment ? (
              <Link
                href={`/appointments/${appointment.id}`}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-deep-teal px-5 py-3 font-sans text-label-lg text-on-primary transition-colors hover:bg-primary"
              >
                <CreditCard className="h-4 w-4" aria-hidden="true" />
                <span>Retry Payment</span>
              </Link>
            ) : null}
            {canReschedule ? (
              <Link
                href={`/dashboard/appointments/${appointment.id}/reschedule`}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-outline px-5 py-3 font-sans text-label-lg text-on-surface transition-colors hover:bg-surface-container"
              >
                <CalendarClock className="h-4 w-4" aria-hidden="true" />
                <span>Reschedule Appointment</span>
              </Link>
            ) : null}
            {canCancel ? (
              <button
                type="button"
                onClick={() => setCancelOpen(true)}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-error/30 px-5 py-3 font-sans text-label-lg text-error transition-colors hover:bg-error/10"
              >
                <XCircle className="h-4 w-4" aria-hidden="true" />
                <span>Cancel Appointment</span>
              </button>
            ) : null}
            {!isPaid && !canRetryPayment && !canReschedule && !canCancel ? (
              <EmptyState
                title="No actions available"
                description="This appointment is closed and cannot be modified."
              />
            ) : null}
          </div>

          <div className="flex items-center justify-center gap-1.5 border-t border-outline pt-4 text-deep-teal">
            <LifeBuoy className="h-4 w-4" aria-hidden="true" />
            <span className="font-sans text-label-md">Contact ProCare Support</span>
          </div>
          <div className="flex items-center justify-center gap-1.5 text-on-surface-variant">
            <FileText className="h-4 w-4" aria-hidden="true" />
            <span className="font-sans text-body-sm">
              Receipts are available only for verified paid transactions.
            </span>
          </div>
        </aside>
      </div>

      <ConfirmDialog
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        title="Cancel this appointment?"
        description={`Cancelling ${appointment.bookingReference} releases your ${formatSlotTime(appointment.start)} slot with ${appointment.doctorName}. This action cannot be undone.`}
        confirmLabel="Confirm Cancel"
        cancelLabel="Keep Appointment"
        destructive
        isPending={cancelMutation.isPending}
        onConfirm={() => cancelMutation.mutate()}
      />
    </div>
  );
}
