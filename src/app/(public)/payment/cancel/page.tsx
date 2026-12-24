"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Ban, RefreshCw, ShieldAlert } from "lucide-react";

import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { paymentsApi } from "@/lib/api/appointments";
import { useAuth } from "@/lib/auth/session";
import { formatCurrency } from "@/lib/utils";

/**
 * Payment cancelled result page।
 * Backend /api/payments/cancel এখানে redirect করে।
 * Server status "paid" হলে success পেজে পাঠাই — কখনো ভুল cancelled দেখাই না।
 */
export default function PaymentCancelPage() {
  const searchParams = useSearchParams();
  const tranId = searchParams.get("tranId") ?? "";
  const { user, isLoading: authLoading } = useAuth();

  const statusQuery = useQuery({
    queryKey: ["payment-status", tranId],
    queryFn: () => paymentsApi.status(tranId),
    enabled: Boolean(tranId) && Boolean(user),
    retry: false,
  });

  const payment = statusQuery.data?.data;

  if (!tranId) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 md:px-6">
        <EmptyState
          title="Missing transaction reference"
          description="We could not find a transaction reference in this link."
          action={
            <Link
              href="/doctors"
              className="mt-2 rounded-full bg-deep-teal px-6 py-2.5 font-sans text-label-lg text-on-primary"
            >
              Find Doctors
            </Link>
          }
        />
      </div>
    );
  }

  if (authLoading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 md:px-6">
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 md:px-6">
        <EmptyState
          title="Sign in to view payment status"
          description="Payment status is private to the owning patient account."
          action={
            <Link
              href={`/login?next=${encodeURIComponent(`/payment/cancel?tranId=${tranId}`)}`}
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
      <div className="mx-auto max-w-3xl px-4 py-12 md:px-6">
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  if (statusQuery.isError || !payment) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 md:px-6">
        <ErrorState
          message={getApiErrorMessage(statusQuery.error)}
          onRetry={() => void statusQuery.refetch()}
        />
      </div>
    );
  }

  if (payment.paymentStatus === "paid") {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 md:px-6">
        <EmptyState
          title="This payment was already verified"
          description="Your transaction is marked paid. View the confirmation for details."
          action={
            <Link
              href={`/payment/success?tranId=${encodeURIComponent(payment.tranId)}`}
              className="mt-2 rounded-full bg-deep-teal px-6 py-2.5 font-sans text-label-lg text-on-primary"
            >
              View Payment Success
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 md:px-6 md:py-12">
      <div className="flex flex-col gap-6 rounded-xl border border-outline bg-surface p-6 shadow-soft sm:p-8">
        <div className="flex flex-col items-center gap-3 border-b border-outline pb-6 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-full border border-outline bg-surface-container text-on-surface-variant">
            <Ban className="h-8 w-8" aria-hidden="true" />
          </div>
          <span className="font-sans text-label-md uppercase tracking-wider text-on-surface-variant">
            Checkout Cancelled
          </span>
          <h1 className="font-display text-headline-lg-mobile text-on-surface md:text-headline-lg">
            You cancelled the payment
          </h1>
          <p className="max-w-lg font-sans text-body-md text-on-surface-variant">
            No amount was charged. You can retry checkout or choose another slot.
          </p>
        </div>

        <div className="flex items-start gap-3 rounded-lg border border-outline bg-soft-mint p-4">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-deep-teal" aria-hidden="true" />
          <div className="flex flex-col gap-1">
            <span className="font-sans text-label-lg text-deep-teal">
              Duplicate-payment protection
            </span>
            <span className="font-sans text-body-sm text-on-surface-variant">
              If your account was already debited, wait 2 minutes and check your dashboard before
              retrying to prevent duplicate charges.
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Link
            href={`/appointments/${payment.appointmentId}`}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-deep-teal px-6 py-3.5 font-sans text-label-lg text-on-primary transition-colors hover:bg-primary"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>Retry Payment</span>
          </Link>
          <Link
            href="/doctors"
            className="inline-flex items-center justify-center gap-2 rounded-full border border-outline bg-surface px-6 py-3.5 font-sans text-label-lg text-on-surface transition-colors hover:bg-surface-container"
          >
            <span>Choose Another Slot</span>
          </Link>
        </div>

        <div className="flex flex-col items-start justify-between gap-3 border-t border-outline pt-4 sm:flex-row sm:items-center">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 font-sans text-label-lg text-deep-teal hover:text-primary"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Return to Patient Dashboard</span>
          </Link>
          <span className="font-sans text-label-md tabular-nums text-on-surface-variant">
            Ref: {payment.tranId} • {formatCurrency(payment.amount, payment.currency)}
          </span>
        </div>
      </div>
    </div>
  );
}
