"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download, Info } from "lucide-react";

import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { operatorFacilitiesApi } from "@/lib/api/facilities";
import { operatorApi } from "@/lib/api/operator";
import { useAuth } from "@/lib/auth/session";
import { addDays, dhakaToday, formatMonthLabel } from "@/lib/doctor";
import {
  buildOperatorAnalyticsCsv,
  collectAllPages,
  computeOperatorAppointmentBreakdown,
  countDoctorsByDepartment,
} from "@/lib/operator";
import { formatCurrency } from "@/lib/utils";

type RangeFilter = "30d" | "90d" | "ytd";

const RANGES: Array<{ key: RangeFilter; label: string }> = [
  { key: "30d", label: "Last 30 Days" },
  { key: "90d", label: "Last 90 Days" },
  { key: "ytd", label: "Year to Date" },
];

const STATUS_LABELS: Record<string, string> = {
  pending: "Pending",
  confirmed: "Confirmed",
  in_progress: "In Progress",
  completed: "Completed",
  cancelled: "Cancelled",
};

const MODE_LABELS: Record<string, string> = {
  online: "Online Video",
  in_person: "In-person Visit",
};

function resolveRange(range: RangeFilter, today: string): { from: string; to: string } {
  if (range === "30d") return { from: addDays(today, -29), to: today };
  if (range === "90d") return { from: addDays(today, -89), to: today };
  return { from: `${today.slice(0, 4)}-01-01`, to: today };
}

export default function OperatorAnalyticsPage() {
  const { user } = useAuth();
  const today = dhakaToday();
  const [facilityId, setFacilityId] = useState("");
  const [range, setRange] = useState<RangeFilter>("30d");

  const facilitiesQuery = useQuery({
    queryKey: ["operator-facilities"],
    queryFn: () => operatorFacilitiesApi.list(),
    enabled: user?.role === "operator",
  });

  const facilities = useMemo(() => facilitiesQuery.data?.data ?? [], [facilitiesQuery.data]);
  const activeFacilityId = facilityId || facilities[0]?.id || "";
  const activeFacility = facilities.find((item) => item.id === activeFacilityId) ?? null;
  const { from, to } = resolveRange(range, today);

  const analyticsQuery = useQuery({
    queryKey: ["operator-facility-analytics", activeFacilityId],
    queryFn: () => operatorFacilitiesApi.analytics(activeFacilityId),
    enabled: Boolean(activeFacilityId),
    retry: false,
  });

  const profileQuery = useQuery({
    queryKey: ["operator-facility-profile", activeFacilityId],
    queryFn: () => operatorApi.facilityProfile(activeFacilityId),
    enabled: Boolean(activeFacilityId),
    retry: false,
  });

  // Distribution-এর জন্য সব page (limit 50) সংগ্রহ করি — একটি page থেকে নয়।
  const appointmentsQuery = useQuery({
    queryKey: ["operator-analytics-appointments", activeFacilityId, from, to],
    queryFn: () =>
      collectAllPages((page) =>
        operatorApi
          .appointments(activeFacilityId, { from, to, page, limit: 50 })
          .then((response) => ({
            data: response.data,
            total: response.total,
            limit: response.limit,
          })),
      ),
    enabled: Boolean(activeFacilityId),
    retry: false,
  });

  const analytics = analyticsQuery.data?.data;
  const profile = profileQuery.data?.data;
  const collected = appointmentsQuery.data;
  const appointments = useMemo(() => collected?.items ?? [], [collected]);
  const truncated = collected?.truncated ?? false;

  const breakdown = useMemo(
    () => computeOperatorAppointmentBreakdown(appointments),
    [appointments],
  );

  const departmentStats = useMemo(
    () => countDoctorsByDepartment(profile?.departments ?? [], profile?.doctors ?? []),
    [profile],
  );

  if (user && user.role !== "operator") {
    return <ErrorState message="This page is available to facility operators only." />;
  }

  const monthly = analytics?.monthly ?? [];
  const maxMonthly = Math.max(1, ...monthly.map((row) => row.total));

  const statusEntries = Object.entries(breakdown.byStatus).sort((a, b) => b[1] - a[1]);
  const modeEntries = Object.entries(breakdown.byMode).sort((a, b) => b[1] - a[1]);

  const handleExport = () => {
    const csv = buildOperatorAnalyticsCsv(monthly);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `operator-analytics-${activeFacility?.slug ?? "facility"}-${range}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const isLoading = facilitiesQuery.isLoading || analyticsQuery.isLoading;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
            Analytics &amp; Reports
          </h1>
          <p className="font-sans text-body-md text-on-surface-variant">
            {activeFacility?.name ?? "Facility"} • Facility performance
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1">
            <span className="font-sans text-label-md text-on-surface-variant">Facility</span>
            <select
              value={activeFacilityId}
              onChange={(event) => setFacilityId(event.target.value)}
              className="rounded-full border border-outline bg-surface px-4 py-2 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
            >
              {facilities.map((facility) => (
                <option key={facility.id} value={facility.id}>
                  {facility.name}
                </option>
              ))}
            </select>
          </label>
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

      <div className="flex items-start gap-2 rounded-xl border border-mint-accent bg-soft-mint px-4 py-3">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-deep-teal" aria-hidden="true" />
        <span className="font-sans text-body-sm text-deep-teal">
          Verified revenue is an all-time server aggregate from SSLCommerz-confirmed payments. The
          backend does not support date-filtered revenue, so the date range applies only to
          appointment distributions below.
        </span>
      </div>

      {isLoading ? (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Skeleton className="h-24 rounded-xl" />
            <Skeleton className="h-24 rounded-xl" />
            <Skeleton className="h-24 rounded-xl" />
            <Skeleton className="h-24 rounded-xl" />
          </div>
          <Skeleton className="h-56 w-full rounded-xl" />
        </div>
      ) : facilitiesQuery.isError ? (
        <ErrorState
          message={getApiErrorMessage(facilitiesQuery.error)}
          onRetry={() => void facilitiesQuery.refetch()}
        />
      ) : facilities.length === 0 ? (
        <EmptyState
          title="No assigned facilities"
          description="Analytics appear once you have an active facility assignment."
        />
      ) : analyticsQuery.isError ? (
        <ErrorState
          message={getApiErrorMessage(analyticsQuery.error)}
          onRetry={() => void analyticsQuery.refetch()}
        />
      ) : (
        <>
          {/* KPI row */}
          <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className="flex flex-col gap-1 rounded-xl border border-outline bg-surface p-4">
              <span className="font-sans text-body-sm text-on-surface-variant">
                Total Appointments
              </span>
              <p className="font-display text-headline-md tabular-nums text-on-surface">
                {analytics?.totalAppointments ?? 0}
              </p>
              <span className="font-sans text-body-sm text-on-surface-variant">All time</span>
            </div>
            <div className="flex flex-col gap-1 rounded-xl border border-outline bg-surface p-4">
              <span className="font-sans text-body-sm text-on-surface-variant">
                Verified Revenue
              </span>
              <p className="font-display text-headline-md tabular-nums text-deep-teal">
                {formatCurrency(analytics?.revenue ?? 0, analytics?.currency ?? "BDT")}
              </p>
              <span className="font-sans text-body-sm text-on-surface-variant">
                SSLCommerz confirmed
              </span>
            </div>
            <div className="flex flex-col gap-1 rounded-xl border border-outline bg-surface p-4">
              <span className="font-sans text-body-sm text-on-surface-variant">
                Completed Visits
              </span>
              <p className="font-display text-headline-md tabular-nums text-on-surface">
                {appointmentsQuery.isLoading ? "—" : breakdown.completed}
              </p>
              <span className="font-sans text-body-sm text-on-surface-variant">
                {appointmentsQuery.isError
                  ? "Unavailable"
                  : `${breakdown.completionRate}% completion rate`}
              </span>
            </div>
            <div className="flex flex-col gap-1 rounded-xl border border-outline bg-surface p-4">
              <span className="font-sans text-body-sm text-on-surface-variant">
                Cancelled Visits
              </span>
              <p className="font-display text-headline-md tabular-nums text-on-surface">
                {appointmentsQuery.isLoading ? "—" : breakdown.cancelled}
              </p>
              <span className="font-sans text-body-sm text-on-surface-variant">
                {appointmentsQuery.isError ? "Unavailable" : "In selected range"}
              </span>
            </div>
          </section>

          {truncated ? (
            <div className="flex items-start gap-2 rounded-xl border border-outline bg-background px-4 py-3">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-on-surface-variant" aria-hidden="true" />
              <span className="font-sans text-body-sm text-on-surface-variant">
                This range has more appointments than can be loaded in one report. Distributions
                below reflect the first {appointments.length} appointments only.
              </span>
            </div>
          ) : null}

          {/* Monthly appointment volume */}
          <section className="flex flex-col gap-4 rounded-xl border border-outline bg-surface p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-title-md text-on-surface">
                  Monthly Appointment Volume
                </h2>
                <p className="font-sans text-body-sm text-on-surface-variant">
                  Server aggregate per month (Asia/Dhaka). Appointment volume, not verified revenue.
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
              <>
                <div className="flex items-end gap-3 overflow-x-auto pb-2">
                  {monthly.map((row) => {
                    const heightPercent = Math.round((row.total / maxMonthly) * 100);
                    return (
                      <div
                        key={row.month}
                        className="flex min-w-14 flex-1 flex-col items-center gap-1.5"
                      >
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
                <span className="font-sans text-body-sm text-on-surface-variant">
                  {formatMonthLabel(`${monthly[0].month}-01`)} –{" "}
                  {formatMonthLabel(`${monthly[monthly.length - 1].month}-01`)}
                </span>
              </>
            )}
          </section>

          {/* Distributions */}
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
            <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-5">
              <h2 className="font-display text-title-md text-on-surface">
                Appointment Status Distribution
              </h2>
              {appointmentsQuery.isLoading ? (
                <Skeleton className="h-32 w-full rounded-lg" />
              ) : appointmentsQuery.isError ? (
                <ErrorState
                  message={getApiErrorMessage(appointmentsQuery.error)}
                  onRetry={() => void appointmentsQuery.refetch()}
                />
              ) : statusEntries.length === 0 ? (
                <p className="font-sans text-body-sm text-on-surface-variant">
                  No appointments in this range.
                </p>
              ) : (
                <div className="flex flex-col gap-2">
                  {statusEntries.map(([status, count]) => {
                    const percent = breakdown.total === 0 ? 0 : Math.round((count / breakdown.total) * 100);
                    return (
                      <div key={status} className="flex flex-col gap-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-sans text-label-md text-on-surface">
                            {STATUS_LABELS[status] ?? status}
                          </span>
                          <span className="font-sans text-label-md tabular-nums text-on-surface-variant">
                            {count} ({percent}%)
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-surface-container">
                          <div
                            className="h-full rounded-full bg-deep-teal"
                            style={{ width: `${Math.max(2, percent)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-5">
              <h2 className="font-display text-title-md text-on-surface">
                Consultation Mode Distribution
              </h2>
              {appointmentsQuery.isLoading ? (
                <Skeleton className="h-32 w-full rounded-lg" />
              ) : appointmentsQuery.isError ? (
                <p className="font-sans text-body-sm text-on-surface-variant">
                  {getApiErrorMessage(appointmentsQuery.error)}
                </p>
              ) : modeEntries.length === 0 ? (
                <p className="font-sans text-body-sm text-on-surface-variant">
                  No appointments in this range.
                </p>
              ) : (
                <div className="flex flex-col gap-2">
                  {modeEntries.map(([mode, count]) => {
                    const percent = breakdown.total === 0 ? 0 : Math.round((count / breakdown.total) * 100);
                    return (
                      <div key={mode} className="flex flex-col gap-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-sans text-label-md text-on-surface">
                            {MODE_LABELS[mode] ?? mode}
                          </span>
                          <span className="font-sans text-label-md tabular-nums text-on-surface-variant">
                            {count} ({percent}%)
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-surface-container">
                          <div
                            className="h-full rounded-full bg-primary"
                            style={{ width: `${Math.max(2, percent)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          {/* Doctor statistics */}
          <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-5">
            <h2 className="font-display text-title-md text-on-surface">
              Affiliated Doctor Statistics
            </h2>
            {appointmentsQuery.isLoading ? (
              <Skeleton className="h-32 w-full rounded-lg" />
            ) : appointmentsQuery.isError ? (
              <p className="font-sans text-body-sm text-on-surface-variant">
                {getApiErrorMessage(appointmentsQuery.error)}
              </p>
            ) : breakdown.byDoctor.length === 0 ? (
              <p className="font-sans text-body-sm text-on-surface-variant">
                No doctor activity in this range.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left">
                  <thead className="border-b border-outline bg-background">
                    <tr>
                      <th className="px-4 py-3 font-sans text-label-md text-on-surface-variant">
                        Doctor
                      </th>
                      <th className="px-4 py-3 font-sans text-label-md text-on-surface-variant">
                        Appointments
                      </th>
                      <th className="px-4 py-3 font-sans text-label-md text-on-surface-variant">
                        Completed
                      </th>
                      <th className="px-4 py-3 font-sans text-label-md text-on-surface-variant">
                        Cancelled
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline">
                    {breakdown.byDoctor.map((doctor) => (
                      <tr key={doctor.doctorId}>
                        <td className="px-4 py-3 font-sans text-body-sm text-on-surface">
                          {doctor.doctorName}
                        </td>
                        <td className="px-4 py-3 font-sans text-body-sm tabular-nums text-on-surface">
                          {doctor.total}
                        </td>
                        <td className="px-4 py-3 font-sans text-body-sm tabular-nums text-deep-teal">
                          {doctor.completed}
                        </td>
                        <td className="px-4 py-3 font-sans text-body-sm tabular-nums text-on-surface-variant">
                          {doctor.cancelled}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Department statistics */}
          <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-5">
            <h2 className="font-display text-title-md text-on-surface">Department Breakdown</h2>
            {profileQuery.isLoading ? (
              <Skeleton className="h-24 w-full rounded-lg" />
            ) : profileQuery.isError ? (
              <p className="font-sans text-body-sm text-on-surface-variant">
                {getApiErrorMessage(profileQuery.error)}
              </p>
            ) : departmentStats.length === 0 ? (
              <p className="font-sans text-body-sm text-on-surface-variant">
                No departments are linked to this facility.
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                {departmentStats.map((department) => (
                  <div
                    key={department.id}
                    className="flex items-center justify-between gap-2 rounded-lg bg-background px-4 py-3"
                  >
                    <span className="font-sans text-label-lg text-on-surface">
                      {department.specialty}
                    </span>
                    <span className="font-sans text-body-sm tabular-nums text-on-surface-variant">
                      {department.doctorCount} affiliated doctor
                      {department.doctorCount === 1 ? "" : "s"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
