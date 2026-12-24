"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  CheckCircle2,
  Loader2,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";

import { ReceiptButton } from "@/components/booking/receipt-button";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { appointmentsApi, paymentsApi } from "@/lib/api/appointments";
import { useAuth } from "@/lib/auth/session";
import { formatDhakaDateTime, getAppointmentStatusLabel } from "@/lib/booking";
import { formatCurrency } from "@/lib/utils";

export default function PaymentSuccessPage() {
  const searchParams = useSearchParams();
  const tranId = searchParams.get("tranId") ?? "";
  const { user, isLoading: authLoading } = useAuth();
  const [pollCount, setPollCount] = useState(0);

  const statusQuery = useQuery({
    queryKey: ["payment-status", tranId],
    queryFn: () => paymentsApi.status(tranId),
    enabled: Boolean(tranId) && Boolean(user),
    retry: false,
  });

  const payment = statusQuery.data?.data;
  const isPaid = payment?.paymentStatus === "paid";
  const isPending = payment?.paymentStatus === "initiated" || payment?.paymentStatus === "review";

  const appointmentQuery = useQuery({
    queryKey: ["appointment-confirmation", payment?.appointmentId],
    queryFn: () => appointmentsApi.get(payment!.appointmentId),
    enabled: Boolean(payment?.appointmentId) && isPaid,
  });

  // Pending verification হলে অল্প কয়েকবার server status আবার জিজ্ঞাসা করি (IPN দেরিতে এলে)।
  useEffect(() => {
    if (!isPending || pollCount >= 5) return;
    const timer = window.setTimeout(() => {
      setPollCount((count) => count + 1);
      void statusQuery.refetch();
    }, 4000);
    return () => window.clearTimeout(timer);
  }, [isPending, pollCount, statusQuery]);

  if (!tranId) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 md:px-6">
        <EmptyState
          title="Missing transaction reference"
          description="We could not find a transaction reference in this link. Check your dashboard for payment status."
          action={
            <Link
              href="/dashboard"
              className="mt-2 rounded-full bg-deep-teal px-6 py-2.5 font-sans text-label-lg text-on-primary"
            >
              Go to Patient Dashboard
            </Link>
          }
        />
      </div>
    );
  }

  if (authLoading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 md:px-6">
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 md:px-6">
        <EmptyState
          title="Sign in to verify your payment"
          description="Payment status is private to the owning patient account."
          action={
            <Link
              href={`/login?next=${encodeURIComponent(`/payment/success?tranId=${tranId}`)}`}
              className="mt-2 rounded-full bg-deep-teal px-6 py-2.5 font-sans text-label-lg text-on-primary"
            >
              Sign In
            </Link>
          }
        />
      </div>
    );
  }

  if (statusQuery.isLoading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 md:px-6">
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  if (statusQuery.isError || !payment) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 md:px-6">
        <ErrorState
          message={getApiErrorMessage(statusQuery.error)}
          onRetry={() => void statusQuery.refetch()}
        />
      </div>
    );
  }

  const appointment = appointmentQuery.data?.data;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 md:px-6 md:py-12">
      {isPaid ? (
        <div className="flex flex-col gap-6 rounded-xl border border-outline bg-surface p-6 shadow-soft sm:p-8">
          <div className="flex flex-col items-center gap-3 border-b border-outline pb-6 text-center">
            <div className="flex h-20 w-20 items-center justify-center rounded-full border border-mint-accent bg-soft-mint text-success">
              <CheckCircle2 className="h-10 w-10" aria-hidden="true" />
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-mint-accent bg-soft-mint px-4 py-1 font-sans text-label-md text-deep-teal">
              <ShieldCheck className="h-4 w-4 text-success" aria-hidden="true" />
              Server-Verified via SSLCommerz
            </span>
            <h1 className="font-display text-headline-lg-mobile text-on-surface md:text-headline-lg">
              Payment successful
            </h1>
            <p className="max-w-lg font-sans text-body-md text-on-surface-variant">
              Your consultation fee has been verified and your appointment slot is now confirmed.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1 rounded-lg border border-outline bg-background p-4">
              <span className="font-sans text-label-md text-on-surface-variant">Amount Paid</span>
              <span className="font-display text-headline-md tabular-nums text-deep-teal">
                {formatCurrency(payment.amount, payment.currency)}
              </span>
              <span className="font-sans text-body-sm text-on-surface-variant">
                Method: SSLCommerz Hosted
              </span>
            </div>
            <div className="flex flex-col gap-1 rounded-lg border border-outline bg-background p-4">
              <span className="font-sans text-label-md text-on-surface-variant">
                Transaction Reference
              </span>
              <span className="break-all font-display text-title-lg tabular-nums text-on-surface">
                {payment.tranId}
              </span>
              <span className="font-sans text-body-sm text-on-surface-variant">
                {payment.validatedAt ? formatDhakaDateTime(payment.validatedAt) : "—"}
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-3 rounded-lg border border-outline bg-background p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-col gap-0.5">
              <span className="font-display text-title-md text-on-surface">
                {appointment ? appointment.doctorName : "Appointment"}
              </span>
              <span className="font-sans text-body-sm text-on-surface-variant">
                {appointment
                  ? `${appointment.clinic} • ${appointment.localDate} at ${appointment.start}`
                  : `Booking reference: ${payment.bookingReference}`}
              </span>
            </div>
            <span className="inline-flex w-fit items-center rounded-full border border-mint-accent bg-soft-mint px-4 py-1 font-sans text-label-md text-deep-teal">
              {getAppointmentStatusLabel(payment.appointmentStatus)}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Link
              href={`/appointments/${payment.appointmentId}`}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-deep-teal px-6 py-3.5 font-sans text-label-lg text-on-primary transition-colors hover:bg-primary"
            >
              <span>View Appointment Confirmation</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <ReceiptButton appointmentId={payment.appointmentId} />
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-4 rounded-xl border border-outline bg-surface p-6 text-center shadow-soft sm:p-8">
          <div className="flex h-20 w-20 items-center justify-center rounded-full border border-outline bg-soft-mint text-deep-teal">
            <Loader2 className="h-10 w-10 animate-spin" aria-hidden="true" />
          </div>
          <span className="rounded-full border border-outline bg-soft-mint px-4 py-1 font-sans text-label-md text-deep-teal">
            {payment.paymentStatus === "review" ? "Under Review" : "Verification Pending"}
          </span>
          <h2 className="font-display text-headline-lg-mobile text-on-surface md:text-headline-lg">
            Confirming your payment with SSLCommerz
          </h2>
          <p className="max-w-lg font-sans text-body-md text-on-surface-variant">
            We received your redirect from SSLCommerz for reference{" "}
            <strong className="tabular-nums text-on-surface">{payment.tranId}</strong> (
            {formatCurrency(payment.amount, payment.currency)}). ProCare is awaiting final
            server-side confirmation before marking your appointment as confirmed.
          </p>
          <div className="flex flex-col gap-3 pt-2 sm:flex-row">
            <button
              type="button"
              onClick={() => void statusQuery.refetch()}
              disabled={statusQuery.isFetching}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-deep-teal px-6 py-3.5 font-sans text-label-lg text-on-primary disabled:opacity-70"
            >
              <RefreshCw
                className={`h-4 w-4 ${statusQuery.isFetching ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              <span>Check Verification Status</span>
            </button>
            <Link
              href="/dashboard"
              className="inline-flex items-center justify-center rounded-full border border-outline bg-surface px-6 py-3.5 font-sans text-label-lg text-on-surface"
            >
              Go to Patient Dashboard
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
