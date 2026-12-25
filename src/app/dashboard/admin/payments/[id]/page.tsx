"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ShieldCheck } from "lucide-react";

import { PatientStatusPill } from "@/components/patient/patient-ui";
import { InvoiceDialogButton } from "@/components/financial/invoice-dialog-button";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { adminTransactionsApi } from "@/lib/api/admin";
import { useAuth } from "@/lib/auth/session";
import { isVerifiedPayment, paymentStatusLabel } from "@/lib/admin";
import { formatDhakaDateTime } from "@/lib/booking";
import { formatCurrency } from "@/lib/utils";

function paymentTone(status: string | undefined): "success" | "neutral" | "danger" | "muted" {
  if (status === "paid") return "success";
  if (status === "failed" || status === "cancelled" || status === "expired") return "danger";
  if (status === "initiated" || status === "review") return "muted";
  return "neutral";
}

export default function AdminPaymentDetailsPage() {
  const params = useParams<{ id: string }>();
  const transactionId = params.id;
  const { user } = useAuth();

  // Dedicated admin detail endpoint — paginated list-এর বাইরের record-ও পাওয়া যায়।
  const transactionsQuery = useQuery({
    queryKey: ["admin-transaction-detail", transactionId],
    queryFn: async () => {
      const response = await adminTransactionsApi.get(transactionId);
      return response.data;
    },
    enabled: Boolean(transactionId) && user?.role === "admin",
    retry: false,
  });

  const transaction = transactionsQuery.data ?? null;

  const verificationLog = useMemo(() => {
    if (!transaction) return [];
    const entries: Array<{ label: string; value: string }> = [];
    entries.push({
      label: "Transaction record created",
      value: formatDhakaDateTime(transaction.createdAt),
    });
    if (transaction.validatedAt) {
      entries.push({
        label: "Server-side validation completed",
        value: formatDhakaDateTime(transaction.validatedAt),
      });
    }
    if (transaction.gatewayStatus) {
      entries.push({ label: "Gateway status", value: transaction.gatewayStatus });
    }
    if (transaction.updatedAt) {
      entries.push({
        label: "Last updated",
        value: formatDhakaDateTime(transaction.updatedAt),
      });
    }
    return entries;
  }, [transaction]);

  if (user && user.role !== "admin") {
    return <ErrorState message="This page is available to administrators only." />;
  }

  if (transactionsQuery.isLoading) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-32 w-full rounded-xl" />
        <Skeleton className="h-48 w-full rounded-xl" />
      </div>
    );
  }

  if (transactionsQuery.isError) {
    return (
      <div className="flex flex-col gap-4">
        <Link
          href="/dashboard/admin/payments"
          className="inline-flex w-fit items-center gap-1.5 font-sans text-label-md text-deep-teal hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Payments
        </Link>
        <ErrorState
          message={getApiErrorMessage(transactionsQuery.error)}
          onRetry={() => void transactionsQuery.refetch()}
        />
      </div>
    );
  }

  if (!transaction) {
    return (
      <div className="flex flex-col gap-4">
        <Link
          href="/dashboard/admin/payments"
          className="inline-flex w-fit items-center gap-1.5 font-sans text-label-md text-deep-teal hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Payments
        </Link>
        <EmptyState
          title="Transaction not found"
          description="No transaction exists with this ID."
        />
      </div>
    );
  }

  const verified = isVerifiedPayment(transaction);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <Link
            href="/dashboard/admin/payments"
            className="inline-flex w-fit items-center gap-1.5 font-sans text-label-md text-deep-teal hover:text-primary"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Payments
          </Link>
          <span className="font-sans text-label-md uppercase tracking-wider tabular-nums text-primary">
            {transaction.tranId ?? transaction.id.slice(-8).toUpperCase()}
          </span>
          <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
            Transaction Details
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <PatientStatusPill
            label={paymentStatusLabel(transaction.paymentStatus)}
            tone={paymentTone(transaction.paymentStatus)}
          />
          {verified ? <PatientStatusPill label="Verified Revenue" tone="success" /> : null}
          {transaction.reconciliationRequired ? (
            <PatientStatusPill label="Reconciliation Required" tone="danger" />
          ) : null}
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-8">
          <section className="flex flex-col gap-4 rounded-xl border border-outline bg-surface p-5 lg:p-6">
            <h2 className="font-display text-title-lg text-on-surface">Transaction Summary</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-0.5 rounded-lg bg-background p-4">
                <span className="font-sans text-body-sm text-on-surface-variant">Amount</span>
                <span className="font-display text-title-md tabular-nums text-deep-teal">
                  {typeof transaction.amount === "number"
                    ? formatCurrency(transaction.amount, transaction.currency ?? "BDT")
                    : "—"}
                </span>
              </div>
              <div className="flex flex-col gap-0.5 rounded-lg bg-background p-4">
                <span className="font-sans text-body-sm text-on-surface-variant">Currency</span>
                <span className="font-display text-title-md text-on-surface">
                  {transaction.currency ?? "—"}
                </span>
              </div>
              <div className="flex flex-col gap-0.5 rounded-lg bg-background p-4">
                <span className="font-sans text-body-sm text-on-surface-variant">
                  Booking Reference
                </span>
                <span className="font-sans text-label-lg tabular-nums text-on-surface">
                  {transaction.bookingReference ?? "—"}
                </span>
              </div>
              <div className="flex flex-col gap-0.5 rounded-lg bg-background p-4">
                <span className="font-sans text-body-sm text-on-surface-variant">
                  Gateway Status
                </span>
                <span className="font-sans text-label-lg text-on-surface">
                  {transaction.gatewayStatus ?? "—"}
                </span>
              </div>
            </div>
            {transaction.appointmentId ? (
              <Link
                href={`/dashboard/admin/appointments/${transaction.appointmentId}`}
                className="inline-flex w-fit rounded-full border border-outline px-4 py-1.5 font-sans text-label-md text-on-surface transition-colors hover:bg-surface-container"
              >
                Open Appointment
              </Link>
            ) : null}
          </section>

          <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-5 lg:p-6">
            <h2 className="font-display text-title-lg text-on-surface">
              SSLCommerz Server-Side Verification Log
            </h2>
            <div className="flex flex-col gap-2">
              {verificationLog.map((entry) => (
                <div
                  key={entry.label}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-background px-4 py-3"
                >
                  <span className="font-sans text-label-lg text-on-surface">{entry.label}</span>
                  <span className="font-sans text-body-sm tabular-nums text-on-surface-variant">
                    {entry.value}
                  </span>
                </div>
              ))}
            </div>
            <p className="font-sans text-body-sm text-on-surface-variant">
              Gateway credentials, tokens and card details are never exposed to the admin interface.
            </p>
          </section>
        </div>

        <aside className="flex min-w-0 flex-col gap-6 lg:col-span-4">
          <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-5 lg:p-6">
            <h2 className="font-display text-title-lg text-on-surface">Reconciliation</h2>
            {transaction.reconciliationRequired ? (
              <div className="flex flex-col gap-1 rounded-lg border border-error/40 bg-background px-4 py-3">
                <span className="font-sans text-label-md text-error">Reconciliation required</span>
                <span className="font-sans text-body-sm text-on-surface">
                  {transaction.reconciliationNote ?? "No reconciliation note recorded."}
                </span>
              </div>
            ) : (
              <p className="font-sans text-body-sm text-on-surface-variant">
                This transaction is not flagged for reconciliation.
              </p>
            )}
            <div className="flex items-start gap-2 rounded-lg border border-outline bg-background px-4 py-3">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-deep-teal" aria-hidden="true" />
              <span className="font-sans text-body-sm text-on-surface-variant">
                Refund review and reconciliation actions are managed from Financial Management.
                Reconciliation never bypasses gateway verification.
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/dashboard/admin/finance"
                className="inline-flex rounded-full bg-deep-teal px-4 py-1.5 font-sans text-label-md text-on-primary transition-colors hover:bg-primary"
              >
                Open Financial Management
              </Link>
              {transaction.appointmentId ? (
                <InvoiceDialogButton
                  appointmentId={transaction.appointmentId}
                  label="View Invoice"
                />
              ) : null}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
