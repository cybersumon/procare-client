"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download, Info } from "lucide-react";

import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import {
  adminAnalyticsApi,
  adminAppointmentsApi,
  adminUsersApi,
} from "@/lib/api/admin";
import { adminDoctorsApi } from "@/lib/api/doctors";
import { adminFacilitiesApi } from "@/lib/api/facilities";
import { useAuth } from "@/lib/auth/session";
import { consultationModeLabel } from "@/lib/admin";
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

export default function AdminAnalyticsPage() {
  const { user } = useAuth();
  const [range, setRange] = useState<RangeFilter>("30d");

  const analyticsQuery = useQuery({
    queryKey: ["admin-analytics"],
    queryFn: () => adminAnalyticsApi.get(),
    enabled: user?.role === "admin",
    retry: false,
  });

  const patientsQuery = useQuery({
    queryKey: ["admin-count", "patients"],
    queryFn: () => adminUsersApi.list({ role: "user", limit: 1 }),
    enabled: user?.role === "admin",
    retry: false,
  });
  const doctorsQuery = useQuery({
    queryKey: ["admin-count", "doctors"],
    queryFn: () => adminUsersApi.list({ role: "doctor", limit: 1 }),
    enabled: user?.role === "admin",
    retry: false,
  });
  const verifiedDoctorsQuery = useQuery({
    queryKey: ["admin-count", "verified-doctors"],
    queryFn: () => adminDoctorsApi.list({ status: "approved", limit: 1 }),
    enabled: user?.role === "admin",
    retry: false,
  });
  const pendingDoctorsQuery = useQuery({
    queryKey: ["admin-count", "pending-doctors"],
    queryFn: () => adminDoctorsApi.list({ status: "pending", limit: 1 }),
    enabled: user?.role === "admin",
    retry: false,
  });
  const facilitiesQuery = useQuery({
    queryKey: ["admin-count", "facilities"],
    queryFn: () => adminFacilitiesApi.list({ limit: 1 }),
    enabled: user?.role === "admin",
    retry: false,
  });
  const activeFacilitiesQuery = useQuery({
    queryKey: ["admin-count", "active-facilities"],
    queryFn: () => adminFacilitiesApi.list({ status: "active", limit: 1 }),
    enabled: user?.role === "admin",
    retry: false,
  });

  // Distribution-এর জন্য সব page (limit 50) সংগ্রহ করি — একটি page থেকে নয়।
  const appointmentsQuery = useQuery({
    queryKey: ["admin-analytics-appointments"],
    queryFn: async () => {
      const items: Array<{
        status: string;
        mode: string;
        facilityId?: string | null;
        fee: number;
      }> = [];
      let page = 1;
      let truncated = false;
      const maxPages = 20;
      while (page <= maxPages) {
        const response = await adminAppointmentsApi.list({ page, limit: 50 });
        items.push(...response.data);
        if (response.data.length === 0) break;
        if (items.length >= response.total) break;
        if (page === maxPages) {
          truncated = true;
          break;
        }
        page += 1;
      }
      return { items, truncated };
    },
    enabled: user?.role === "admin",
    retry: false,
  });

  const collected = appointmentsQuery.data;
  const appointments = useMemo(() => collected?.items ?? [], [collected]);
  const truncated = collected?.truncated ?? false;

  const breakdown = useMemo(() => {
    const byStatus: Record<string, number> = {};
    const byMode: Record<string, number> = {};
    const byFacility: Record<string, number> = {};
    for (const appointment of appointments) {
      byStatus[appointment.status] = (byStatus[appointment.status] ?? 0) + 1;
      byMode[appointment.mode] = (byMode[appointment.mode] ?? 0) + 1;
      const key = appointment.facilityId ?? "unassigned";
      byFacility[key] = (byFacility[key] ?? 0) + 1;
    }
    return { byStatus, byMode, byFacility, total: appointments.length };
  }, [appointments]);

  const facilities = useMemo(
    () => facilitiesQuery.data?.data ?? [],
    [facilitiesQuery.data],
  );

  const analytics = analyticsQuery.data?.data;

  const handleExport = () => {
    // CSV-তে শুধু প্রকৃত লোড হওয়া aggregate ডেটা — কোনো অনুমান নয়।
    const lines: string[] = [];
    lines.push("Section,Metric,Value");
    lines.push(`Summary,Registered Patients,${patientsQuery.data?.total ?? ""}`);
    lines.push(`Summary,Doctors,${doctorsQuery.data?.total ?? ""}`);
    lines.push(`Summary,Verified Doctors,${verifiedDoctorsQuery.data?.total ?? ""}`);
    lines.push(`Summary,Pending Doctor Verifications,${pendingDoctorsQuery.data?.total ?? ""}`);
    lines.push(`Summary,Facilities,${facilitiesQuery.data?.total ?? ""}`);
    lines.push(`Summary,Active Facilities,${activeFacilitiesQuery.data?.total ?? ""}`);
    lines.push(`Summary,Verified Revenue (${analytics?.currency ?? "BDT"}),${analytics?.revenue ?? ""}`);
    lines.push(`Summary,Paid Appointments,${analytics?.paidAppointmentCount ?? ""}`);
    lines.push(`Summary,Loaded Appointments,${breakdown.total}`);
    for (const [status, count] of statusEntries) {
      lines.push(`Status,${STATUS_LABELS[status] ?? status},${count}`);
    }
    for (const [mode, count] of modeEntries) {
      lines.push(`Mode,${consultationModeLabel(mode)},${count}`);
    }
    for (const [facilityId, count] of facilityEntries) {
      const name =
        facilityId === "unassigned"
          ? "Unassigned / Chamber"
          : (facilities.find((item) => item.id === facilityId)?.name ?? facilityId);
      lines.push(`Facility,${name},${count}`);
    }
    for (const row of analytics?.topSpecialties ?? []) {
      lines.push(`Specialty,${row.specialty},${row.appointmentCount}`);
    }
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `admin-analytics-${range}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  if (user && user.role !== "admin") {
    return <ErrorState message="This page is available to administrators only." />;
  }

  const statusEntries = Object.entries(breakdown.byStatus).sort((a, b) => b[1] - a[1]);
  const modeEntries = Object.entries(breakdown.byMode).sort((a, b) => b[1] - a[1]);
  const facilityEntries = Object.entries(breakdown.byFacility).sort((a, b) => b[1] - a[1]);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
            Platform Analytics &amp; Reports
          </h1>
          <p className="font-sans text-body-md text-on-surface-variant">
            System-wide platform performance
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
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
            className="inline-flex items-center gap-1.5 rounded-full border border-outline bg-surface px-4 py-2 font-sans text-label-md text-on-surface transition-colors hover:bg-surface-container"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Export CSV
          </button>
        </div>
      </div>

      <div className="flex items-start gap-2 rounded-xl border border-mint-accent bg-soft-mint px-4 py-3">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-deep-teal" aria-hidden="true" />
        <span className="font-sans text-body-sm text-deep-teal">
          Verified payment volume represents gross SSLCommerz-confirmed consultation fees across all
          facilities, distinct from platform net earnings. The backend does not support
          date-filtered aggregates, so the date range applies only to the CSV export label.
        </span>
      </div>

      {/* KPI grid */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="flex flex-col gap-1 rounded-xl border border-outline bg-surface p-4">
          <span className="font-sans text-body-sm text-on-surface-variant">Registered Patients</span>
          <p className="font-display text-headline-md tabular-nums text-on-surface">
            {patientsQuery.isLoading
              ? "—"
              : patientsQuery.isError
                ? "—"
                : (patientsQuery.data?.total ?? 0)}
          </p>
          <span className="font-sans text-label-md text-on-surface-variant">
            {patientsQuery.isError ? "Unavailable" : "All time"}
          </span>
        </div>
        <div className="flex flex-col gap-1 rounded-xl border border-outline bg-surface p-4">
          <span className="font-sans text-body-sm text-on-surface-variant">Doctors</span>
          <p className="font-display text-headline-md tabular-nums text-on-surface">
            {doctorsQuery.isLoading
              ? "—"
              : doctorsQuery.isError
                ? "—"
                : (doctorsQuery.data?.total ?? 0)}
          </p>
          <span className="font-sans text-label-md text-on-surface-variant">
            {verifiedDoctorsQuery.isError
              ? "Verified count unavailable"
              : `${verifiedDoctorsQuery.data?.total ?? 0} verified • ${
                  pendingDoctorsQuery.data?.total ?? 0
                } pending`}
          </span>
        </div>
        <div className="flex flex-col gap-1 rounded-xl border border-outline bg-surface p-4">
          <span className="font-sans text-body-sm text-on-surface-variant">Facilities</span>
          <p className="font-display text-headline-md tabular-nums text-on-surface">
            {facilitiesQuery.isLoading
              ? "—"
              : facilitiesQuery.isError
                ? "—"
                : (facilitiesQuery.data?.total ?? 0)}
          </p>
          <span className="font-sans text-label-md text-on-surface-variant">
            {activeFacilitiesQuery.isError
              ? "Active count unavailable"
              : `${activeFacilitiesQuery.data?.total ?? 0} active`}
          </span>
        </div>
        <div className="flex flex-col gap-1 rounded-xl border border-outline bg-surface p-4">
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
          <span className="font-sans text-label-md text-on-surface-variant">
            {analyticsQuery.isError
              ? "Unavailable"
              : `${analytics?.paidAppointmentCount ?? 0} paid appointments`}
          </span>
        </div>
      </section>

      {truncated ? (
        <div className="flex items-start gap-2 rounded-xl border border-outline bg-background px-4 py-3">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-on-surface-variant" aria-hidden="true" />
          <span className="font-sans text-body-sm text-on-surface-variant">
            The platform has more appointments than can be loaded in one report. Distributions below
            reflect the first {appointments.length} appointments only.
          </span>
        </div>
      ) : null}

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        {/* Status distribution */}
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
              No appointments recorded yet.
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              {statusEntries.map(([status, count]) => {
                const percent =
                  breakdown.total === 0 ? 0 : Math.round((count / breakdown.total) * 100);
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

        {/* Mode distribution */}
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
              No appointments recorded yet.
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              {modeEntries.map(([mode, count]) => {
                const percent =
                  breakdown.total === 0 ? 0 : Math.round((count / breakdown.total) * 100);
                return (
                  <div key={mode} className="flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-sans text-label-md text-on-surface">
                        {consultationModeLabel(mode)}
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

      {/* Facility breakdown */}
      <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-5">
        <h2 className="font-display text-title-md text-on-surface">
          Facility Appointment Breakdown
        </h2>
        {appointmentsQuery.isLoading ? (
          <Skeleton className="h-32 w-full rounded-lg" />
        ) : appointmentsQuery.isError ? (
          <p className="font-sans text-body-sm text-on-surface-variant">
            {getApiErrorMessage(appointmentsQuery.error)}
          </p>
        ) : facilityEntries.length === 0 ? (
          <EmptyState
            title="No facility activity"
            description="Facility appointment breakdown will appear once appointments exist."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead className="border-b border-outline bg-background">
                <tr>
                  <th className="px-4 py-3 font-sans text-label-md text-on-surface-variant">Facility</th>
                  <th className="px-4 py-3 font-sans text-label-md text-on-surface-variant">Appointments</th>
                  <th className="px-4 py-3 font-sans text-label-md text-on-surface-variant">Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline">
                {facilityEntries.map(([facilityId, count]) => {
                  const name =
                    facilityId === "unassigned"
                      ? "Unassigned / Chamber"
                      : (facilities.find((item) => item.id === facilityId)?.name ?? facilityId);
                  const percent =
                    breakdown.total === 0 ? 0 : Math.round((count / breakdown.total) * 100);
                  return (
                    <tr key={facilityId}>
                      <td className="px-4 py-3 font-sans text-body-sm text-on-surface">{name}</td>
                      <td className="px-4 py-3 font-sans text-body-sm tabular-nums text-on-surface">
                        {count}
                      </td>
                      <td className="px-4 py-3 font-sans text-body-sm tabular-nums text-on-surface-variant">
                        {percent}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Top specialties */}
      <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-5">
        <h2 className="font-display text-title-md text-on-surface">Top Specialties</h2>
        {analyticsQuery.isLoading ? (
          <Skeleton className="h-24 w-full rounded-lg" />
        ) : analyticsQuery.isError ? (
          <p className="font-sans text-body-sm text-on-surface-variant">
            {getApiErrorMessage(analyticsQuery.error)}
          </p>
        ) : (analytics?.topSpecialties ?? []).length === 0 ? (
          <p className="font-sans text-body-sm text-on-surface-variant">
            No specialty activity recorded yet.
          </p>
        ) : (
          <div className="flex flex-col gap-2">
            {(analytics?.topSpecialties ?? []).map((row) => (
              <div
                key={row.specialty}
                className="flex items-center justify-between gap-2 rounded-lg bg-background px-4 py-3"
              >
                <span className="font-sans text-label-lg text-on-surface">{row.specialty}</span>
                <span className="font-sans text-body-sm tabular-nums text-on-surface-variant">
                  {row.appointmentCount} appointment{row.appointmentCount === 1 ? "" : "s"}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
