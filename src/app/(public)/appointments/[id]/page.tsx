"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "react-toastify";
import {
  ArrowLeft,
  ArrowRight,
  CalendarCheck,
  CreditCard,
  Loader2,
  MapPin,
  RefreshCw,
  Stethoscope,
} from "lucide-react";

import { ReceiptButton } from "@/components/booking/receipt-button";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { ApiError, getApiErrorMessage } from "@/lib/api/client";
import { appointmentsApi, paymentsApi } from "@/lib/api/appointments";
import { doctorsApi } from "@/lib/api/doctors";
import { facilitiesApi } from "@/lib/api/facilities";
import { useAuth } from "@/lib/auth/session";
import {
  formatLocalDate,
  formatSlotTime,
  getAppointmentStatusLabel,
  getPaymentStatusLabel,
} from "@/lib/booking";
import { isOptimizableImage } from "@/lib/media";
import { formatCurrency } from "@/lib/utils";

export default function AppointmentConfirmationPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const appointmentId = params.id;
  const { user, isLoading: authLoading } = useAuth();
  const [retryError, setRetryError] = useState<string | null>(null);

  const appointmentQuery = useQuery({
    queryKey: ["appointment-confirmation", appointmentId],
    queryFn: () => appointmentsApi.get(appointmentId),
    enabled: Boolean(appointmentId) && Boolean(user),
    retry: false,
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

  // Payment status server-verified — appointmentId দিয়ে payment history থেকে মিলিয়ে দেখি।
  const paymentsQuery = useQuery({
    queryKey: ["payments-me"],
    queryFn: () => paymentsApi.me({ limit: 100 }),
    enabled: Boolean(user) && Boolean(appointment),
  });

  const payment = paymentsQuery.data?.data.find(
    (record) => record.appointmentId === appointmentId,
  );

  const retryMutation = useMutation({
    mutationFn: async () => {
      if (!appointment) throw new Error("Appointment not found.");
      const result = await paymentsApi.init(appointment.id);
      return result.data;
    },
    onSuccess: (paymentData) => {
      toast.success("Redirecting to SSLCommerz…");
      window.location.assign(paymentData.gatewayUrl);
    },
    onError: (error) => {
      if (error instanceof ApiError && error.status === 401) {
        router.push(`/login?next=${encodeURIComponent(`/appointments/${appointmentId}`)}`);
        return;
      }
      setRetryError(getApiErrorMessage(error));
    },
  });

  if (authLoading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12 md:px-6">
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 md:px-6">
        <EmptyState
          title="Sign in to view this appointment"
          description="Appointment details are private to the owning patient account."
          action={
            <Link
              href={`/login?next=${encodeURIComponent(`/appointments/${appointmentId}`)}`}
              className="mt-2 rounded-full bg-deep-teal px-6 py-2.5 font-sans text-label-lg text-on-primary"
            >
              Sign In
            </Link>
          }
        />
      </div>
    );
  }

  if (appointmentQuery.isLoading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12 md:px-6">
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  if (appointmentQuery.isError || !appointment) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12 md:px-6">
        <ErrorState
          message={getApiErrorMessage(appointmentQuery.error)}
          onRetry={() => void appointmentQuery.refetch()}
        />
      </div>
    );
  }

  const doctor = doctorQuery.data?.data;
  const facility = facilityQuery.data?.data;
  const isConfirmed = appointment.status === "confirmed";
  const isPending = appointment.status === "pending";
  const isPaid = payment?.paymentStatus === "paid";
  const paymentLabel = payment
    ? getPaymentStatusLabel(payment.paymentStatus)
    : "No payment record";
  const appointmentLabel = getAppointmentStatusLabel(appointment.status);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 md:px-6 md:py-12">
      <div className="mb-4 flex items-center justify-between rounded-full border border-outline bg-surface px-4 py-2 shadow-soft lg:hidden">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 font-sans text-label-md text-on-surface"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Dashboard
        </Link>
        <span className="font-sans text-label-md tabular-nums text-deep-teal">
          {appointment.bookingReference}
        </span>
      </div>

      <section className="flex flex-col gap-6 rounded-xl border border-outline bg-surface p-5 shadow-soft sm:p-8">
        <div className="flex flex-col gap-4 border-b border-outline pb-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex flex-col gap-1">
            <span className="font-sans text-label-md uppercase tracking-wider tabular-nums text-primary">
              Booking Reference • {appointment.bookingReference}
            </span>
            <h1 className="font-display text-headline-lg-mobile text-on-surface md:text-headline-lg">
              {isConfirmed
                ? "Appointment confirmed"
                : isPending
                  ? "Appointment pending confirmation"
                  : appointmentLabel}
            </h1>
            <p className="font-sans text-body-md text-on-surface-variant">
              {isConfirmed
                ? "Both your SSLCommerz payment and chamber slot have been verified by ProCare."
                : isPending
                  ? "Your payment is being verified by the backend. Your appointment will be marked confirmed once server verification completes."
                  : "This appointment is no longer active."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex flex-col gap-1 rounded-lg border border-outline bg-background px-4 py-3">
              <span className="font-sans text-label-md text-on-surface-variant">
                Payment Status
              </span>
              <div className="inline-flex items-center gap-1.5 text-deep-teal">
                <CreditCard
                  className={`h-4 w-4 ${isPaid ? "text-success" : "text-on-surface-variant"}`}
                  aria-hidden="true"
                />
                <span className="font-sans text-label-lg">{paymentLabel}</span>
              </div>
            </div>
            <div className="flex flex-col gap-1 rounded-lg border border-mint-accent bg-soft-mint px-4 py-3">
              <span className="font-sans text-label-md text-deep-teal">Appointment Status</span>
              <div className="inline-flex items-center gap-1.5 text-deep-teal">
                <CalendarCheck
                  className={`h-4 w-4 ${isConfirmed ? "text-success" : "text-on-surface-variant"}`}
                  aria-hidden="true"
                />
                <span className="font-sans text-label-lg">{appointmentLabel}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
          <div className="flex items-center gap-4 lg:col-span-7">
            {isOptimizableImage(doctor?.avatarUrl) ? (
              <span className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-surface-container">
                <Image
                  src={doctor.avatarUrl}
                  alt={appointment.doctorName}
                  fill
                  sizes="96px"
                  className="object-cover object-top"
                />
              </span>
            ) : (
              <span className="flex h-24 w-24 shrink-0 items-center justify-center rounded-xl bg-surface-container text-primary">
                <Stethoscope className="h-10 w-10" aria-hidden="true" />
              </span>
            )}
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

          <div className="flex flex-col gap-1 rounded-lg border border-outline bg-background p-4 lg:col-span-5">
            <span className="font-sans text-label-md text-on-surface-variant">
              Consultation Date &amp; Time
            </span>
            <span className="font-display text-title-lg tabular-nums text-on-surface">
              {formatLocalDate(appointment.localDate, { weekday: true, year: true })} •{" "}
              {formatSlotTime(appointment.start)}
            </span>
            <span className="font-sans text-body-sm text-on-surface-variant">
              {appointment.mode === "online" ? "Online consultation" : "In-person visit"}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 border-t border-outline pt-4 sm:grid-cols-3">
          <div className="flex flex-col gap-1 rounded-lg bg-background p-4">
            <span className="font-sans text-label-md text-on-surface-variant">
              Healthcare Facility
            </span>
            <span className="font-display text-title-md text-on-surface">
              {facility?.name ?? appointment.clinic}
            </span>
            {facility ? (
              <span className="inline-flex items-start gap-1 font-sans text-body-sm text-on-surface-variant">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {facility.address}, {facility.city}
              </span>
            ) : null}
          </div>
          <div className="flex flex-col gap-1 rounded-lg bg-background p-4">
            <span className="font-sans text-label-md text-on-surface-variant">Patient</span>
            <span className="font-display text-title-md text-on-surface">{user.name}</span>
            <span className="font-sans text-body-sm text-on-surface-variant">{user.email}</span>
          </div>
          <div className="flex flex-col gap-1 rounded-lg bg-background p-4">
            <span className="font-sans text-label-md text-on-surface-variant">
              Consultation Fee
            </span>
            <span className="font-display text-title-lg tabular-nums text-deep-teal">
              {formatCurrency(appointment.fee)}
            </span>
            {payment ? (
              <span className="font-sans text-body-sm tabular-nums text-on-surface-variant">
                Ref: {payment.tranId}
              </span>
            ) : null}
          </div>
        </div>

        {retryError ? (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 font-sans text-body-sm text-red-700">
            {retryError}
          </p>
        ) : null}

        <div className="flex flex-col gap-4 border-t border-outline pt-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-col gap-3 sm:flex-row">
            {isPending && !isPaid ? (
              <button
                type="button"
                onClick={() => {
                  setRetryError(null);
                  if (retryMutation.isPending) return;
                  retryMutation.mutate();
                }}
                disabled={retryMutation.isPending}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-deep-teal px-6 py-3.5 font-sans text-label-lg text-on-primary transition-colors hover:bg-primary disabled:cursor-not-allowed disabled:opacity-70"
              >
                {retryMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                )}
                <span>{retryMutation.isPending ? "Preparing checkout…" : "Retry Payment"}</span>
              </button>
            ) : (
              <Link
                href="/dashboard"
                className="inline-flex items-center justify-center gap-2 rounded-full bg-deep-teal px-6 py-3.5 font-sans text-label-lg text-on-primary transition-colors hover:bg-primary"
              >
                <span>View Appointment</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            )}
            {isPaid ? <ReceiptButton appointmentId={appointment.id} label="View Receipt" /> : null}
          </div>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 font-sans text-label-lg text-deep-teal hover:text-primary"
          >
            <span>Return to Patient Dashboard</span>
          </Link>
        </div>
      </section>
    </div>
  );
}
