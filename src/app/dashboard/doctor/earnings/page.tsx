"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { Download, Wallet } from "lucide-react";

import { Pagination } from "@/components/ui/pagination";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { doctorApi } from "@/lib/api/doctor";
import { financialApi } from "@/lib/api/financial";
import { formatMonthLabel, dhakaToday } from "@/lib/doctor";
import { resolveDateRangePreset } from "@/lib/financial";
import { formatCurrency } from "@/lib/utils";

type RangeFilter = "3m" | "6m" | "12m" | "all";

const RANGES: Array<{ key: RangeFilter; label: string; months: number | null }> = [
  { key: "3m", label: "Last 3 months", months: 3 },
  { key: "6m", label: "Last 6 months", months: 6 },
  { key: "12m", label: "Last 12 months", months: 12 },
  { key: "all", label: "All time", months: null },
];

export default function DoctorEarningsPage() {
  const [range, setRange] = useState<RangeFilter>("6m");
  const [txRange, setTxRange] = useState<"30d" | "90d" | "ytd" | "all">("90d");
  const [txPage, setTxPage] = useState(1);
  const [exporting, setExporting] = useState(false);

  const analyticsQuery = useQuery({
    queryKey: ["doctor-analytics"],
    queryFn: () => doctorApi.analytics(),
    retry: false,
  });

  const txFilters = useMemo(() => {
    return resolveDateRangePreset(txRange, dhakaToday());
  }, [txRange]);

  const transactionsQuery = useQuery({
    queryKey: ["doctor-transactions", txRange, txPage],
    queryFn: () =>
      financialApi.doctorTransactions({
        ...txFilters,
        page: txPage,
        limit: 10,
      }),
    retry: false,
  });

  const handleExport = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      await financialApi.exportDoctorTransactions(txFilters);
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    } finally {
      setExporting(false);
    }
  };

  const analytics = analyticsQuery.data?.data;

  const monthly = useMemo(() => {
    const rows = analytics?.monthly ?? [];
    const selected = RANGES.find((item) => item.key === range);
    const filtered =
      selected?.months == null ? rows : rows.slice(Math.max(0, rows.length - selected.months));
    return filtered;
  }, [analytics, range]);

  const maxTotal = Math.max(1, ...monthly.map((row) => row.total));

  if (analyticsQuery.isLoading) {
    return (
      <div className="flex flex-col gap-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Skeleton className="h-28 rounded-xl" />
          <Skeleton className="h-28 rounded-xl" />
          <Skeleton className="h-28 rounded-xl" />
        </div>
        <Skeleton className="h-56 w-full rounded-xl" />
      </div>
    );
  }

  if (analyticsQuery.isError || !analytics) {
    return (
      <ErrorState
        message={getApiErrorMessage(analyticsQuery.error)}
        onRetry={() => void analyticsQuery.refetch()}
      />
    );
  }

  const latestMonth = monthly.length > 0 ? monthly[monthly.length - 1] : null;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
            Earnings &amp; Payments
          </h1>
          <p className="font-sans text-body-md text-on-surface-variant">
            Server-verified consultation payments only. Unpaid or unverified appointments are never
            counted as earnings.
          </p>
        </div>
        <label className="flex flex-col gap-1">
          <span className="font-sans text-label-md text-on-surface-variant">Date range</span>
          <select
            value={range}
            onChange={(event) => setRange(event.target.value as RangeFilter)}
            className="rounded-full border border-outline bg-surface px-4 py-2 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
          >
            {RANGES.map((item) => (
              <option key={item.key} value={item.key}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* KPI row */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="flex flex-col gap-1 rounded-xl border border-outline bg-surface p-5">
          <span className="font-sans text-body-sm text-on-surface-variant">
            Verified Consultation Payments
          </span>
          <p className="font-display text-headline-md tabular-nums text-deep-teal">
            {formatCurrency(analytics.revenue, analytics.currency)}
          </p>
          <span className="font-sans text-body-sm tabular-nums text-on-surface-variant">
            {analytics.paidAppointmentCount} paid appointment
            {analytics.paidAppointmentCount === 1 ? "" : "s"}
          </span>
        </div>
        <div className="flex flex-col gap-1 rounded-xl border border-outline bg-surface p-5">
          <span className="font-sans text-body-sm text-on-surface-variant">Total Appointments</span>
          <p className="font-display text-headline-md tabular-nums text-on-surface">
            {analytics.totalAppointments}
          </p>
          <span className="font-sans text-body-sm text-on-surface-variant">
            All statuses, all time
          </span>
        </div>
        <div className="flex flex-col gap-1 rounded-xl border border-outline bg-surface p-5">
          <span className="font-sans text-body-sm text-on-surface-variant">
            Latest Month Activity
          </span>
          <p className="font-display text-headline-md tabular-nums text-on-surface">
            {latestMonth ? latestMonth.total : 0}
          </p>
          <span className="font-sans text-body-sm tabular-nums text-on-surface-variant">
            {latestMonth ? formatMonthLabel(`${latestMonth.month}-01`) : "No monthly data"}
          </span>
        </div>
      </section>

      {/* Monthly appointment chart */}
      <section className="flex flex-col gap-4 rounded-xl border border-outline bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-title-md text-on-surface">
              Monthly Appointment Volume
            </h2>
            <p className="font-sans text-body-sm text-on-surface-variant">
              Appointment counts per month (Asia/Dhaka). This is appointment volume, not verified
              revenue.
            </p>
          </div>
          <span className="rounded-full border border-mint-accent bg-soft-mint px-2.5 py-0.5 font-sans text-label-md text-deep-teal">
            Appointments
          </span>
        </div>

        {monthly.length === 0 ? (
          <EmptyState
            title="No monthly data"
            description="Monthly appointment activity will appear here once appointments exist."
          />
        ) : (
          <div className="flex items-end gap-3 overflow-x-auto pb-2">
            {monthly.map((row) => {
              const heightPercent = Math.round((row.total / maxTotal) * 100);
              return (
                <div key={row.month} className="flex min-w-14 flex-1 flex-col items-center gap-1.5">
                  <span className="font-sans text-label-md tabular-nums text-on-surface">
                    {row.total}
                  </span>
                  <div className="flex h-32 w-full items-end">
                    <div
                      className="w-full rounded-t-lg bg-deep-teal"
                      style={{ height: `${Math.max(4, heightPercent)}%` }}
                      role="img"
                      aria-label={`${row.month}: ${row.total} appointments`}
                    />
                  </div>
                  <span className="font-sans text-label-sm tabular-nums text-on-surface-variant">
                    {row.month.slice(5)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Monthly breakdown table */}
      {monthly.length > 0 ? (
        <section className="overflow-hidden rounded-xl border border-outline bg-surface">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-outline px-5 py-4">
            <h2 className="font-display text-title-md text-on-surface">Monthly Breakdown</h2>
            <span className="font-sans text-body-sm text-on-surface-variant">
              Appointment status counts per month
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead className="border-b border-outline bg-background">
                <tr>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Month</th>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Total</th>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Pending</th>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Confirmed</th>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">In Progress</th>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Completed</th>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Cancelled</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline">
                {monthly.map((row) => (
                  <tr key={row.month}>
                    <td className="whitespace-nowrap px-5 py-3 font-sans text-label-lg tabular-nums text-on-surface">
                      {formatMonthLabel(`${row.month}-01`)}
                    </td>
                    <td className="px-5 py-3 font-sans text-body-sm tabular-nums text-on-surface">
                      {row.total}
                    </td>
                    <td className="px-5 py-3 font-sans text-body-sm tabular-nums text-on-surface-variant">
                      {row.pending}
                    </td>
                    <td className="px-5 py-3 font-sans text-body-sm tabular-nums text-on-surface-variant">
                      {row.confirmed}
                    </td>
                    <td className="px-5 py-3 font-sans text-body-sm tabular-nums text-on-surface-variant">
                      {row.inProgress}
                    </td>
                    <td className="px-5 py-3 font-sans text-body-sm tabular-nums text-deep-teal">
                      {row.completed}
                    </td>
                    <td className="px-5 py-3 font-sans text-body-sm tabular-nums text-on-surface-variant">
                      {row.cancelled}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {/* Transaction history */}
      <section className="flex flex-col gap-4 rounded-xl border border-outline bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-title-md text-on-surface">
              Verified Transaction History
            </h2>
            <p className="font-sans text-body-sm text-on-surface-variant">
              Gateway-verified consultation payments only. Calculated earnings are not settled
              payouts.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={txRange}
              onChange={(event) => {
                setTxRange(event.target.value as "30d" | "90d" | "ytd" | "all");
                setTxPage(1);
              }}
              aria-label="Transaction date range"
              className="rounded-full border border-outline bg-surface px-4 py-2 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
            >
              <option value="30d">Last 30 days</option>
              <option value="90d">Last 90 days</option>
              <option value="ytd">Year to date</option>
              <option value="all">All time</option>
            </select>
            <button
              type="button"
              onClick={() => void handleExport()}
              disabled={exporting}
              className="inline-flex items-center gap-1.5 rounded-full border border-outline px-4 py-2 font-sans text-label-md text-on-surface transition-colors hover:bg-surface-container disabled:opacity-60"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              {exporting ? "Exporting…" : "Export CSV"}
            </button>
          </div>
        </div>

        {transactionsQuery.data ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="flex flex-col gap-0.5 rounded-lg border border-outline bg-background p-3">
              <span className="font-sans text-label-md text-on-surface-variant">Gross</span>
              <span className="font-display text-title-md tabular-nums text-on-surface">
                {formatCurrency(transactionsQuery.data.summary.gross)}
              </span>
            </div>
            <div className="flex flex-col gap-0.5 rounded-lg border border-outline bg-background p-3">
              <span className="font-sans text-label-md text-on-surface-variant">Commission</span>
              <span className="font-display text-title-md tabular-nums text-on-surface">
                {transactionsQuery.data.summary.commissionAvailable
                  ? formatCurrency(transactionsQuery.data.summary.commission ?? 0)
                  : "Unavailable"}
              </span>
            </div>
            <div className="flex flex-col gap-0.5 rounded-lg border border-outline bg-background p-3">
              <span className="font-sans text-label-md text-on-surface-variant">Refunds</span>
              <span className="font-display text-title-md tabular-nums text-on-surface">
                {formatCurrency(transactionsQuery.data.summary.refunds ?? 0)}
              </span>
            </div>
            <div className="flex flex-col gap-0.5 rounded-lg border border-outline bg-background p-3">
              <span className="font-sans text-label-md text-on-surface-variant">Net earnings</span>
              <span className="font-display text-title-md tabular-nums text-deep-teal">
                {transactionsQuery.data.summary.commissionAvailable &&
                transactionsQuery.data.summary.net !== null
                  ? formatCurrency(transactionsQuery.data.summary.net)
                  : "Unavailable"}
              </span>
            </div>
          </div>
        ) : null}

        {transactionsQuery.isLoading ? (
          <Skeleton className="h-40 w-full rounded-xl" />
        ) : transactionsQuery.isError ? (
          <ErrorState
            message={getApiErrorMessage(transactionsQuery.error)}
            onRetry={() => void transactionsQuery.refetch()}
          />
        ) : (transactionsQuery.data?.data ?? []).length === 0 ? (
          <EmptyState
            title="No verified transactions"
            description="Verified consultation payments in this date range will appear here."
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead className="border-b border-outline bg-background">
                  <tr>
                    <th className="px-4 py-3 font-sans text-label-md text-on-surface-variant">
                      Booking
                    </th>
                    <th className="px-4 py-3 font-sans text-label-md text-on-surface-variant">
                      Transaction
                    </th>
                    <th className="px-4 py-3 font-sans text-label-md text-on-surface-variant">
                      Amount
                    </th>
                    <th className="px-4 py-3 font-sans text-label-md text-on-surface-variant">
                      Commission
                    </th>
                    <th className="px-4 py-3 font-sans text-label-md text-on-surface-variant">
                      Net
                    </th>
                    <th className="px-4 py-3 font-sans text-label-md text-on-surface-variant">
                      Verified
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline">
                  {(transactionsQuery.data?.data ?? []).map((tx) => (
                    <tr key={tx.id}>
                      <td className="px-4 py-3 font-sans text-body-sm tabular-nums text-on-surface">
                        {tx.bookingReference ?? "—"}
                      </td>
                      <td className="px-4 py-3 font-sans text-body-sm tabular-nums text-on-surface-variant">
                        {tx.tranId ?? "—"}
                      </td>
                      <td className="px-4 py-3 font-sans text-body-sm tabular-nums text-on-surface">
                        {formatCurrency(tx.amount, tx.currency)}
                      </td>
                      <td className="px-4 py-3 font-sans text-body-sm tabular-nums text-on-surface-variant">
                        {tx.commission
                          ? formatCurrency(tx.commission.commissionMinor / 100, tx.currency)
                          : "Unavailable"}
                      </td>
                      <td className="px-4 py-3 font-sans text-body-sm tabular-nums text-deep-teal">
                        {tx.commission
                          ? formatCurrency(tx.commission.netMinor / 100, tx.currency)
                          : formatCurrency(tx.amount, tx.currency)}
                      </td>
                      <td className="px-4 py-3 font-sans text-body-sm tabular-nums text-on-surface-variant">
                        {tx.validatedAt ? new Date(tx.validatedAt).toLocaleDateString() : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination
              page={txPage}
              limit={transactionsQuery.data?.limit ?? 10}
              total={transactionsQuery.data?.total ?? 0}
              onPageChange={setTxPage}
            />
          </>
        )}

        <div className="flex items-start gap-2 rounded-lg border border-outline bg-background p-4">
          <Wallet className="mt-0.5 h-4 w-4 shrink-0 text-deep-teal" aria-hidden="true" />
          <p className="font-sans text-body-sm text-on-surface-variant">
            Net earnings are calculated from verified payments and commission snapshots. They are
            not settled payouts — no payout record exists in the system.
          </p>
        </div>
      </section>
    </div>
  );
}
