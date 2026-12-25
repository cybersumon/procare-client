"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download, Info } from "lucide-react";

import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { doctorApi } from "@/lib/api/doctor";
import { formatMonthLabel } from "@/lib/doctor";
import { computeDoctorAppointmentStats } from "@/lib/doctor";
import { formatCurrency } from "@/lib/utils";

type RangeFilter = "3m" | "6m" | "12m" | "all";

const RANGES: Array<{ key: RangeFilter; label: string; months: number | null }> = [
  { key: "3m", label: "Last 3 months", months: 3 },
  { key: "6m", label: "Last 6 months", months: 6 },
  { key: "12m", label: "Last 12 months", months: 12 },
  { key: "all", label: "All time", months: null },
];

const STATUS_LABELS: Record<string, string> = {
  pending: "Pending",
  confirmed: "Confirmed",
  in_progress: "In Progress",
  completed: "Completed",
  cancelled: "Cancelled",
};

export default function DoctorAnalyticsPage() {
  const [range, setRange] = useState<RangeFilter>("6m");

  const queueQuery = useQuery({
    queryKey: ["doctor-queue", "analytics"],
    queryFn: () => doctorApi.queue({ limit: 50 }),
  });
  const analyticsQuery = useQuery({
    queryKey: ["doctor-analytics"],
    queryFn: () => doctorApi.analytics(),
    retry: false,
  });

  const appointments = useMemo(() => queueQuery.data?.data ?? [], [queueQuery.data]);
  const stats = useMemo(() => computeDoctorAppointmentStats(appointments), [appointments]);
  const analytics = analyticsQuery.data?.data;

  const monthly = useMemo(() => {
    const rows = analytics?.monthly ?? [];
    const selected = RANGES.find((item) => item.key === range);
    return selected?.months == null ? rows : rows.slice(Math.max(0, rows.length - selected.months));
  }, [analytics, range]);

  const maxMonthly = Math.max(1, ...monthly.map((row) => row.total));

  const statusEntries = Object.entries(stats.byStatus).sort((a, b) => b[1] - a[1]);
  const modeEntries = Object.entries(stats.byMode).sort((a, b) => b[1] - a[1]);

  const handleExport = () => {
    const header = ["Month", "Total", "Pending", "Confirmed", "InProgress", "Completed", "Cancelled"];
    const lines = [
      header.join(","),
      ...monthly.map((row) =>
        [row.month, row.total, row.pending, row.confirmed, row.inProgress, row.completed, row.cancelled].join(","),
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `doctor-analytics-${range}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  if (queueQuery.isLoading) {
    return (
      <div className="flex flex-col gap-6">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Skeleton className="h-24 rounded-xl" />
          <Skeleton className="h-24 rounded-xl" />
          <Skeleton className="h-24 rounded-xl" />
          <Skeleton className="h-24 rounded-xl" />
        </div>
        <Skeleton className="h-56 w-full rounded-xl" />
      </div>
    );
  }

  if (queueQuery.isError) {
    return (
      <ErrorState
        message={getApiErrorMessage(queueQuery.error)}
        onRetry={() => void queueQuery.refetch()}
      />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
            Analytics &amp; Reports
          </h1>
          <p className="font-sans text-body-md text-on-surface-variant">
            Appointment statistics from your assigned appointments. Financial metrics are shown
            separately and only from server-verified payments.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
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
          <button
            type="button"
            onClick={handleExport}
            disabled={monthly.length === 0}
            className="inline-flex items-center gap-1.5 rounded-full border border-outline bg-surface px-4 py-2 font-sans text-label-md text-on-surface transition-colors hover:bg-surface-container disabled:opacity-60"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Export CSV
          </button>
        </div>
      </div>

      {/* KPI row */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="flex flex-col gap-1 rounded-xl border border-outline bg-surface p-4">
          <span className="font-sans text-body-sm text-on-surface-variant">Total Appointments</span>
          <p className="font-display text-headline-md tabular-nums text-on-surface">{stats.total}</p>
        </div>
        <div className="flex flex-col gap-1 rounded-xl border border-outline bg-surface p-4">
          <span className="font-sans text-body-sm text-on-surface-variant">
            Completed Consultations
          </span>
          <p className="font-display text-headline-md tabular-nums text-deep-teal">
            {stats.completed}
          </p>
        </div>
        <div className="flex flex-col gap-1 rounded-xl border border-outline bg-surface p-4">
          <span className="font-sans text-body-sm text-on-surface-variant">Unique Patients</span>
          <p className="font-display text-headline-md tabular-nums text-on-surface">
            {stats.uniquePatients}
          </p>
        </div>
        <div className="flex flex-col gap-1 rounded-xl border border-outline bg-surface p-4">
          <span className="font-sans text-body-sm text-on-surface-variant">
            Cancelled / No-Show
          </span>
          <p className="font-display text-headline-md tabular-nums text-on-surface">
            {stats.cancelled}
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Monthly trend */}
        <section className="flex min-w-0 flex-col gap-4 rounded-xl border border-outline bg-surface p-5 lg:col-span-8">
          <h2 className="font-display text-title-md text-on-surface">
            Appointment &amp; Consultation Trends
          </h2>
          {monthly.length === 0 ? (
            <EmptyState
              title="No trend data"
              description="Monthly appointment trends will appear once appointments exist."
            />
          ) : (
            <div className="flex items-end gap-3 overflow-x-auto pb-2">
              {monthly.map((row) => {
                const heightPercent = Math.round((row.total / maxMonthly) * 100);
                return (
                  <div key={row.month} className="flex min-w-14 flex-1 flex-col items-center gap-1.5">
                    <span className="font-sans text-label-md tabular-nums text-on-surface">
                      {row.total}
                    </span>
                    <div className="flex h-36 w-full items-end">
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

        {/* Facility breakdown */}
        <section className="flex min-w-0 flex-col gap-3 rounded-xl border border-outline bg-surface p-5 lg:col-span-4">
          <h2 className="font-display text-title-md text-on-surface">Facility Breakdown</h2>
          {stats.byFacility.length === 0 ? (
            <p className="font-sans text-body-sm text-on-surface-variant">No facility data.</p>
          ) : (
            <div className="flex flex-col gap-2">
              {stats.byFacility.map((item) => (
                <div key={item.facility} className="flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-2 font-sans text-body-sm">
                    <span className="truncate text-on-surface">{item.facility}</span>
                    <span className="shrink-0 font-sans text-label-md tabular-nums text-deep-teal">
                      {item.percent}% ({item.count})
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-background">
                    <div
                      className="h-full rounded-full bg-deep-teal"
                      style={{ width: `${item.percent}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        {/* Status distribution */}
        <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-5">
          <h2 className="font-display text-title-md text-on-surface">
            Appointment Status Distribution
          </h2>
          {statusEntries.length === 0 ? (
            <p className="font-sans text-body-sm text-on-surface-variant">No appointment data.</p>
          ) : (
            <div className="flex flex-col gap-2">
              {statusEntries.map(([status, count]) => {
                const percent = stats.total > 0 ? Math.round((count / stats.total) * 100) : 0;
                return (
                  <div key={status} className="flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-2 font-sans text-body-sm">
                      <span className="text-on-surface">{STATUS_LABELS[status] ?? status}</span>
                      <span className="tabular-nums text-on-surface-variant">
                        {count} ({percent}%)
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-background">
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Mode distribution */}
        <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-5">
          <h2 className="font-display text-title-md text-on-surface">
            Consultation Mode Distribution
          </h2>
          {modeEntries.length === 0 ? (
            <p className="font-sans text-body-sm text-on-surface-variant">No mode data.</p>
          ) : (
            <div className="flex flex-col gap-2">
              {modeEntries.map(([mode, count]) => {
                const percent = stats.total > 0 ? Math.round((count / stats.total) * 100) : 0;
                return (
                  <div key={mode} className="flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-2 font-sans text-body-sm">
                      <span className="text-on-surface">
                        {mode === "online" ? "Online" : "In-person"}
                      </span>
                      <span className="tabular-nums text-on-surface-variant">
                        {count} ({percent}%)
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-background">
                      <div
                        className="h-full rounded-full bg-mint-accent"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Verified financial metrics */}
      <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-title-md text-on-surface">
            Verified Financial Metrics
          </h2>
          <span className="rounded-full border border-mint-accent bg-soft-mint px-2.5 py-0.5 font-sans text-label-md text-deep-teal">
            Server-verified
          </span>
        </div>
        {analyticsQuery.isLoading ? (
          <Skeleton className="h-16 w-full" />
        ) : analyticsQuery.isError ? (
          <p className="font-sans text-body-sm text-on-surface-variant">
            {getApiErrorMessage(analyticsQuery.error)}
          </p>
        ) : analytics ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="flex flex-col gap-1 rounded-lg bg-background p-4">
              <span className="font-sans text-body-sm text-on-surface-variant">
                Verified Revenue
              </span>
              <span className="font-display text-title-md tabular-nums text-deep-teal">
                {formatCurrency(analytics.revenue, analytics.currency)}
              </span>
            </div>
            <div className="flex flex-col gap-1 rounded-lg bg-background p-4">
              <span className="font-sans text-body-sm text-on-surface-variant">
                Paid Appointments
              </span>
              <span className="font-display text-title-md tabular-nums text-on-surface">
                {analytics.paidAppointmentCount}
              </span>
            </div>
            <div className="flex flex-col gap-1 rounded-lg bg-background p-4">
              <span className="font-sans text-body-sm text-on-surface-variant">
                Average Rating
              </span>
              <span className="font-display text-title-md tabular-nums text-on-surface">
                {analytics.averageRating !== null
                  ? `${analytics.averageRating.toFixed(1)} (${analytics.reviewCount})`
                  : "No reviews"}
              </span>
            </div>
          </div>
        ) : null}
        <div className="flex items-start gap-2 rounded-lg border border-outline bg-background p-4">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-deep-teal" aria-hidden="true" />
          <p className="font-sans text-body-sm text-on-surface-variant">
            Appointment statistics above are calculated from your assigned appointments. Verified
            revenue comes only from server-validated payments. Monthly trend labels:{" "}
            {monthly.length > 0
              ? `${formatMonthLabel(`${monthly[0].month}-01`)} – ${formatMonthLabel(
                  `${monthly[monthly.length - 1].month}-01`,
                )}`
              : "none"}
            .
          </p>
        </div>
      </section>
    </div>
  );
}
