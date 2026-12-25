"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Receipt } from "lucide-react";

import { ReceiptButton } from "@/components/booking/receipt-button";
import { InvoiceDialogButton } from "@/components/financial/invoice-dialog-button";
import { RefundRequestButton } from "@/components/financial/refund-request-button";
import { PatientStatusPill, paymentTone } from "@/components/patient/patient-ui";
import { Pagination } from "@/components/ui/pagination";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { appointmentsApi, paymentsApi } from "@/lib/api/appointments";
import { financialApi } from "@/lib/api/financial";
import { formatDhakaDateTime, getPaymentStatusLabel } from "@/lib/booking";
import { REFUND_STATUS_LABELS, refundStatusTone } from "@/lib/financial";
import { formatCurrency } from "@/lib/utils";

type PaymentFilter = "all" | "paid" | "pending" | "failed" | "cancelled";

const FILTERS: Array<{ key: PaymentFilter; label: string }> = [
  { key: "all", label: "All" },
  { key: "paid", label: "Verified" },
  { key: "pending", label: "Pending" },
  { key: "failed", label: "Failed" },
  { key: "cancelled", label: "Cancelled" },
];

function matchesFilter(status: string, filter: PaymentFilter): boolean {
  if (filter === "all") return true;
  if (filter === "paid") return status === "paid";
  if (filter === "pending") return status === "initiated" || status === "review";
  if (filter === "failed") return status === "failed" || status === "expired";
  return status === "cancelled";
}

export default function PatientPaymentsPage() {
  const [filter, setFilter] = useState<PaymentFilter>("all");
  const [page, setPage] = useState(1);

  const paymentsQuery = useQuery({
    queryKey: ["patient-payments", page],
    queryFn: () => paymentsApi.me({ page, limit: 10 }),
  });

  const appointmentsQuery = useQuery({
    queryKey: ["patient-appointments", "payments"],
    queryFn: () => appointmentsApi.mine({ limit: 50 }),
  });

  const refundsQuery = useQuery({
    queryKey: ["patient-refunds"],
    queryFn: () => financialApi.myRefunds({ page: 1, limit: 20 }),
    retry: false,
  });

  const appointmentById = useMemo(() => {
    const map = new Map<string, { doctorName: string; bookingReference: string; status: string }>();
    for (const appointment of appointmentsQuery.data?.data ?? []) {
      map.set(appointment.id, {
        doctorName: appointment.doctorName,
        bookingReference: appointment.bookingReference,
        status: appointment.status,
      });
    }
    return map;
  }, [appointmentsQuery.data]);

  const payments = paymentsQuery.data?.data ?? [];
  const visiblePayments = payments.filter((payment) =>
    matchesFilter(payment.paymentStatus, filter),
  );

  const paidPayments = payments.filter((payment) => payment.paymentStatus === "paid");
  const totalPaid = paidPayments.reduce((sum, payment) => sum + payment.amount, 0);
  const pendingPayments = payments.filter((payment) =>
    ["initiated", "review"].includes(payment.paymentStatus),
  );
  const pendingTotal = pendingPayments.reduce((sum, payment) => sum + payment.amount, 0);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <span className="font-sans text-label-md uppercase tracking-wider text-primary">
          Billing &amp; SSLCommerz Ledger
        </span>
        <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
          Payments &amp; Receipts
        </h1>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="flex flex-col gap-1 rounded-xl border border-outline bg-surface p-5">
          <span className="font-sans text-label-md text-on-surface-variant">
            Total Verified Paid
          </span>
          <span className="font-display text-headline-md tabular-nums text-deep-teal lg:text-headline-lg">
            {formatCurrency(totalPaid)}
          </span>
          <span className="font-sans text-body-sm text-on-surface-variant">
            Across {paidPayments.length} verified {paidPayments.length === 1 ? "payment" : "payments"}
          </span>
        </div>
        <div className="flex flex-col gap-1 rounded-xl border border-outline bg-surface p-5">
          <span className="font-sans text-label-md text-on-surface-variant">
            Pending Verification
          </span>
          <span className="font-display text-headline-md tabular-nums text-on-surface lg:text-headline-lg">
            {formatCurrency(pendingTotal)}
          </span>
          <span className="font-sans text-body-sm text-on-surface-variant">
            {pendingPayments.length} awaiting gateway confirmation
          </span>
        </div>
        <div className="flex flex-col gap-1 rounded-xl border border-outline bg-surface p-5">
          <span className="font-sans text-label-md text-on-surface-variant">Total Transactions</span>
          <span className="font-display text-headline-md tabular-nums text-on-surface lg:text-headline-lg">
            {paymentsQuery.data?.total ?? 0}
          </span>
          <span className="font-sans text-body-sm text-on-surface-variant">
            All records belong to your account
          </span>
        </div>
      </div>

      {/* Filters */}
      <div
        className="flex w-fit items-center gap-1 overflow-x-auto rounded-full border border-outline bg-surface p-1"
        role="tablist"
        aria-label="Filter payments by status"
      >
        {FILTERS.map((item) => {
          const active = filter === item.key;
          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilter(item.key)}
              className={`shrink-0 rounded-full px-4 py-1.5 font-sans text-label-md transition-colors ${
                active
                  ? "bg-deep-teal text-on-primary"
                  : "text-on-surface-variant hover:text-on-surface"
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {paymentsQuery.isLoading ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-20 w-full rounded-xl" />
          <Skeleton className="h-20 w-full rounded-xl" />
        </div>
      ) : paymentsQuery.isError ? (
        <ErrorState
          message={getApiErrorMessage(paymentsQuery.error)}
          onRetry={() => void paymentsQuery.refetch()}
        />
      ) : visiblePayments.length === 0 ? (
        <EmptyState
          title="No payment records found"
          description="Your SSLCommerz transactions and receipts will appear here after you book an appointment."
          action={
            <Link
              href="/doctors"
              className="mt-2 rounded-full bg-deep-teal px-5 py-2.5 font-sans text-label-lg text-on-primary"
            >
              Find a Doctor
            </Link>
          }
        />
      ) : (
        <>
          {/* Desktop table */}
          <section className="hidden overflow-hidden rounded-xl border border-outline bg-surface lg:block">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead className="border-b border-outline bg-background">
                  <tr>
                    <th className="px-5 py-4 font-sans text-label-md text-on-surface-variant">
                      Transaction &amp; Date
                    </th>
                    <th className="px-5 py-4 font-sans text-label-md text-on-surface-variant">
                      Consultation
                    </th>
                    <th className="px-5 py-4 font-sans text-label-md text-on-surface-variant">
                      Amount
                    </th>
                    <th className="px-5 py-4 font-sans text-label-md text-on-surface-variant">
                      Status
                    </th>
                    <th className="px-5 py-4 text-right font-sans text-label-md text-on-surface-variant">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline">
                  {visiblePayments.map((payment) => {
                    const appointment = appointmentById.get(payment.appointmentId);
                    const isPaid = payment.paymentStatus === "paid";
                    return (
                      <tr key={payment.id} className="transition-colors hover:bg-background/60">
                        <td className="px-5 py-4">
                          <div className="flex flex-col">
                            <span className="font-sans text-label-lg tabular-nums text-on-surface">
                              {payment.tranId}
                            </span>
                            <span className="font-sans text-body-sm tabular-nums text-on-surface-variant">
                              {formatDhakaDateTime(payment.createdAt)}
                            </span>
                          </div>
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex flex-col">
                            <span className="font-sans text-label-lg text-on-surface">
                              {appointment?.doctorName ?? payment.bookingReference}
                            </span>
                            <span className="font-sans text-body-sm tabular-nums text-on-surface-variant">
                              {payment.bookingReference}
                            </span>
                          </div>
                        </td>
                        <td className="px-5 py-4">
                          <span className="font-display text-title-md tabular-nums text-on-surface">
                            {formatCurrency(payment.amount, payment.currency)}
                          </span>
                        </td>
                        <td className="px-5 py-4">
                          <PatientStatusPill
                            label={getPaymentStatusLabel(payment.paymentStatus)}
                            tone={paymentTone(payment.paymentStatus)}
                          />
                        </td>
                        <td className="px-5 py-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <InvoiceDialogButton appointmentId={payment.appointmentId} />
                            {isPaid ? (
                              <>
                                <RefundRequestButton
                                  paymentId={payment.id}
                                  amount={payment.amount}
                                  currency={payment.currency}
                                />
                                <ReceiptButton
                                  appointmentId={payment.appointmentId}
                                  label="View Receipt"
                                  className="inline-flex items-center gap-1.5 rounded-full bg-deep-teal px-4 py-1.5 font-sans text-label-md text-on-primary transition-colors hover:bg-primary disabled:opacity-70"
                                />
                              </>
                            ) : (
                              <Link
                                href={`/dashboard/appointments/${payment.appointmentId}`}
                                className="inline-flex items-center gap-1.5 rounded-full border border-outline px-4 py-1.5 font-sans text-label-md text-on-surface transition-colors hover:bg-surface-container"
                              >
                                View Details
                              </Link>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Mobile cards */}
          <div className="flex flex-col gap-3 lg:hidden">
            {visiblePayments.map((payment) => {
              const appointment = appointmentById.get(payment.appointmentId);
              const isPaid = payment.paymentStatus === "paid";
              return (
                <article
                  key={payment.id}
                  className="flex flex-col gap-2 rounded-xl border border-outline bg-surface p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <PatientStatusPill
                      label={getPaymentStatusLabel(payment.paymentStatus)}
                      tone={paymentTone(payment.paymentStatus)}
                    />
                    <span className="font-display text-title-md tabular-nums text-on-surface">
                      {formatCurrency(payment.amount, payment.currency)}
                    </span>
                  </div>
                  <span className="font-display text-title-md text-on-surface">
                    {appointment?.doctorName ?? payment.bookingReference}
                  </span>
                  <span className="font-sans text-body-sm tabular-nums text-on-surface-variant">
                    {payment.tranId} • {formatDhakaDateTime(payment.createdAt)}
                  </span>
                  {isPaid ? (
                    <ReceiptButton
                      appointmentId={payment.appointmentId}
                      label="View Receipt"
                      className="mt-1 inline-flex w-full items-center justify-center gap-2 rounded-full bg-deep-teal px-4 py-2 font-sans text-label-md text-on-primary disabled:opacity-70"
                    />
                  ) : (
                    <Link
                      href={`/dashboard/appointments/${payment.appointmentId}`}
                      className="mt-1 inline-flex w-full items-center justify-center gap-2 rounded-full border border-outline px-4 py-2 font-sans text-label-md text-on-surface"
                    >
                      <Receipt className="h-4 w-4" aria-hidden="true" />
                      View Details
                    </Link>
                  )}
                  <InvoiceDialogButton
                    appointmentId={payment.appointmentId}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-outline px-4 py-2 font-sans text-label-md text-on-surface"
                  />
                </article>
              );
            })}
          </div>

          <Pagination
            page={page}
            limit={paymentsQuery.data?.limit ?? 10}
            total={paymentsQuery.data?.total ?? 0}
            onPageChange={setPage}
          />
        </>
      )}

      {/* Refund status */}
      {(refundsQuery.data?.data ?? []).length > 0 ? (
        <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-5">
          <h2 className="font-display text-title-md text-on-surface">Refund Requests</h2>
          <div className="flex flex-col gap-2">
            {(refundsQuery.data?.data ?? []).map((refund) => (
              <article
                key={refund.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-outline bg-background p-3"
              >
                <div className="flex flex-col gap-0.5">
                  <span className="font-sans text-label-md tabular-nums text-on-surface">
                    {refund.refundReference}
                  </span>
                  <span className="font-sans text-body-sm text-on-surface-variant">
                    {refund.reason}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-display text-title-md tabular-nums text-on-surface">
                    {formatCurrency(Number(refund.amount), refund.currency)}
                  </span>
                  <PatientStatusPill
                    label={REFUND_STATUS_LABELS[refund.status]}
                    tone={refundStatusTone(refund.status)}
                  />
                </div>
              </article>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
