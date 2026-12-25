"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Info, Search } from "lucide-react";

import { PatientStatusPill } from "@/components/patient/patient-ui";
import { InvoiceDialogButton } from "@/components/financial/invoice-dialog-button";
import { Pagination } from "@/components/ui/pagination";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { adminAnalyticsApi, adminTransactionsApi } from "@/lib/api/admin";
import { useAuth } from "@/lib/auth/session";
import { isVerifiedPayment, paymentStatusLabel } from "@/lib/admin";
import { formatDhakaDateTime } from "@/lib/booking";
import { formatCurrency } from "@/lib/utils";

type StatusFilter = "all" | "paid" | "initiated" | "failed" | "cancelled" | "expired" | "review";

const STATUS_FILTERS: Array<{ key: StatusFilter; label: string }> = [
  { key: "all", label: "All" },
  { key: "paid", label: "Verified" },
  { key: "initiated", label: "Pending" },
  { key: "failed", label: "Failed" },
  { key: "cancelled", label: "Cancelled" },
  { key: "expired", label: "Expired" },
  { key: "review", label: "Needs Review" },
];

function paymentTone(status: string | undefined): "success" | "neutral" | "danger" | "muted" {
  if (status === "paid") return "success";
  if (status === "failed" || status === "cancelled" || status === "expired") return "danger";
  if (status === "initiated" || status === "review") return "muted";
  return "neutral";
}

export default function AdminPaymentsPage() {
  const { user } = useAuth();
  const [status, setStatus] = useState<StatusFilter>("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const analyticsQuery = useQuery({
    queryKey: ["admin-analytics"],
    queryFn: () => adminAnalyticsApi.get(),
    enabled: user?.role === "admin",
    retry: false,
  });

  const transactionsQuery = useQuery({
    queryKey: ["admin-transactions", status, page],
    queryFn: () =>
      adminTransactionsApi.list({
        page,
        limit: 10,
        ...(status === "all" ? {} : { status }),
      }),
    enabled: user?.role === "admin",
  });

  const allTransactions = useMemo(
    () => transactionsQuery.data?.data ?? [],
    [transactionsQuery.data],
  );

  const transactions = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!needle) return allTransactions;
    return allTransactions.filter(
      (transaction) =>
        (transaction.tranId ?? "").toLowerCase().includes(needle) ||
        (transaction.bookingReference ?? "").toLowerCase().includes(needle),
    );
  }, [allTransactions, search]);

  if (user && user.role !== "admin") {
    return <ErrorState message="This page is available to administrators only." />;
  }

  const analytics = analyticsQuery.data?.data;
  const total = transactionsQuery.data?.total ?? 0;
  const limit = transactionsQuery.data?.limit ?? 10;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
          Payments &amp; Transactions
        </h1>
        <p className="font-sans text-body-md text-on-surface-variant">
          SSLCommerz server-side verified ledger
        </p>
      </div>

      <div className="flex items-start gap-2 rounded-xl border border-mint-accent bg-soft-mint px-4 py-3">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-deep-teal" aria-hidden="true" />
        <span className="font-sans text-body-sm text-deep-teal">
          Only server-verified payments (paid, BDT, validated, not flagged for reconciliation)
          contribute to received revenue. Unpaid and reconciliation-required transactions are
          excluded.
        </span>
      </div>

      {/* Verified revenue summary */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="flex flex-col gap-1 rounded-xl border border-outline bg-surface p-5">
          <span className="font-sans text-body-sm text-on-surface-variant">
            Verified Payment Volume
          </span>
          <p className="font-display text-headline-md tabular-nums text-deep-teal">
            {analyticsQuery.isLoading
              ? "—"
              : analyticsQuery.isError || !analytics
                ? "—"
                : formatCurrency(analytics.revenue, analytics.currency)}
          </p>
          <span className="font-sans text-body-sm text-on-surface-variant">
            {analyticsQuery.isError
              ? "Unavailable"
              : `${analytics?.paidAppointmentCount ?? 0} paid appointments`}
          </span>
        </div>
        <div className="flex flex-col gap-1 rounded-xl border border-outline bg-surface p-5">
          <span className="font-sans text-body-sm text-on-surface-variant">
            Transaction Records
          </span>
          <p className="font-display text-headline-md tabular-nums text-on-surface">
            {transactionsQuery.isLoading ? "—" : transactionsQuery.isError ? "—" : total}
          </p>
          <span className="font-sans text-body-sm text-on-surface-variant">
            {transactionsQuery.isError ? "Unavailable" : "All statuses"}
          </span>
        </div>
        <div className="flex flex-col gap-1 rounded-xl border border-outline bg-surface p-5">
          <span className="font-sans text-body-sm text-on-surface-variant">Currency</span>
          <p className="font-display text-headline-md text-on-surface">BDT</p>
          <span className="font-sans text-body-sm text-on-surface-variant">
            Bangladesh Taka (gross)
          </span>
        </div>
      </section>

      <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-4">
        <div className="flex items-center gap-1 overflow-x-auto" role="tablist" aria-label="Filter by payment status">
          {STATUS_FILTERS.map((item) => {
            const active = status === item.key;
            return (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setStatus(item.key);
                  setPage(1);
                }}
                className={`shrink-0 rounded-full px-4 py-1.5 font-sans text-label-md transition-colors ${
                  active
                    ? "bg-deep-teal text-on-primary"
                    : "text-on-surface-variant hover:bg-surface-container"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
        <label className="relative w-full lg:w-80">
          <span className="sr-only">Search transactions</span>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-on-surface-variant"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search transaction or booking ref..."
            className="w-full rounded-full border border-outline bg-background py-1.5 pl-9 pr-4 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </label>
        {search.trim() ? (
          <span className="font-sans text-label-sm text-on-surface-variant">
            Search applies to the current page only.
          </span>
        ) : null}
      </section>

      {transactionsQuery.isLoading ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-20 w-full rounded-xl" />
          <Skeleton className="h-20 w-full rounded-xl" />
        </div>
      ) : transactionsQuery.isError ? (
        <ErrorState
          message={getApiErrorMessage(transactionsQuery.error)}
          onRetry={() => void transactionsQuery.refetch()}
        />
      ) : transactions.length === 0 ? (
        <EmptyState
          title="No transactions found"
          description="Try a different status filter or search term."
        />
      ) : (
        <>
          {/* Desktop table */}
          <section className="hidden overflow-hidden rounded-xl border border-outline bg-surface lg:block">
            <table className="w-full border-collapse text-left">
              <thead className="border-b border-outline bg-background">
                <tr>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Transaction ID</th>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Booking Ref</th>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Amount</th>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Verification</th>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Created</th>
                  <th className="px-5 py-3 text-right font-sans text-label-md text-on-surface-variant">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline">
                {transactions.map((transaction) => (
                  <tr key={transaction.id}>
                    <td className="px-5 py-4 font-sans text-label-md tabular-nums text-primary">
                      {transaction.tranId ?? transaction.id.slice(-8).toUpperCase()}
                    </td>
                    <td className="px-5 py-4 font-sans text-body-sm tabular-nums text-on-surface">
                      {transaction.bookingReference ?? "—"}
                    </td>
                    <td className="px-5 py-4 font-sans text-body-sm tabular-nums text-on-surface">
                      {typeof transaction.amount === "number"
                        ? formatCurrency(transaction.amount, transaction.currency ?? "BDT")
                        : "—"}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <PatientStatusPill
                          label={paymentStatusLabel(transaction.paymentStatus)}
                          tone={paymentTone(transaction.paymentStatus)}
                        />
                        {isVerifiedPayment(transaction) ? (
                          <PatientStatusPill label="Verified" tone="success" />
                        ) : null}
                        {transaction.reconciliationRequired ? (
                          <PatientStatusPill label="Reconciliation" tone="danger" />
                        ) : null}
                      </div>
                    </td>
                    <td className="px-5 py-4 font-sans text-body-sm tabular-nums text-on-surface">
                      {formatDhakaDateTime(transaction.createdAt)}
                    </td>
                    <td className="px-5 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {transaction.appointmentId ? (
                          <InvoiceDialogButton
                            appointmentId={transaction.appointmentId}
                            label="Invoice"
                          />
                        ) : null}
                        <Link
                          href={`/dashboard/admin/payments/${transaction.id}`}
                          className="inline-flex whitespace-nowrap rounded-full bg-deep-teal px-4 py-1.5 font-sans text-label-md text-on-primary transition-colors hover:bg-primary"
                        >
                          Inspect
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          {/* Mobile cards */}
          <div className="flex flex-col gap-3 lg:hidden">
            {transactions.map((transaction) => (
              <article
                key={transaction.id}
                className="flex flex-col gap-2 rounded-xl border border-outline bg-surface p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-sans text-label-md tabular-nums text-primary">
                    {transaction.tranId ?? transaction.id.slice(-8).toUpperCase()}
                  </span>
                  <PatientStatusPill
                    label={paymentStatusLabel(transaction.paymentStatus)}
                    tone={paymentTone(transaction.paymentStatus)}
                  />
                </div>
                <span className="font-sans text-body-sm tabular-nums text-on-surface">
                  {transaction.bookingReference ?? "—"}
                </span>
                <span className="font-sans text-body-sm tabular-nums text-on-surface-variant">
                  {typeof transaction.amount === "number"
                    ? formatCurrency(transaction.amount, transaction.currency ?? "BDT")
                    : "—"}{" "}
                  • {formatDhakaDateTime(transaction.createdAt)}
                </span>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {isVerifiedPayment(transaction) ? (
                    <PatientStatusPill label="Verified" tone="success" />
                  ) : null}
                  {transaction.reconciliationRequired ? (
                    <PatientStatusPill label="Reconciliation" tone="danger" />
                  ) : null}
                  <Link
                    href={`/dashboard/admin/payments/${transaction.id}`}
                    className="rounded-full bg-deep-teal px-4 py-1.5 font-sans text-label-md text-on-primary"
                  >
                    Inspect
                  </Link>
                  {transaction.appointmentId ? (
                    <InvoiceDialogButton
                      appointmentId={transaction.appointmentId}
                      label="Invoice"
                    />
                  ) : null}
                </div>
              </article>
            ))}
          </div>

          <Pagination page={page} limit={limit} total={total} onPageChange={setPage} />
        </>
      )}
    </div>
  );
}
