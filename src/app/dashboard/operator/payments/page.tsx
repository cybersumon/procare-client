"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Info, Wallet } from "lucide-react";

import { PatientStatusPill, appointmentTone, paymentTone } from "@/components/patient/patient-ui";
import { Pagination } from "@/components/ui/pagination";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { operatorFacilitiesApi } from "@/lib/api/facilities";
import { operatorApi } from "@/lib/api/operator";
import { useAuth } from "@/lib/auth/session";
import {
  formatLocalDate,
  formatSlotTime,
  getAppointmentStatusLabel,
  getPaymentStatusLabel,
} from "@/lib/booking";
import { addDays, dhakaToday, formatMonthLabel } from "@/lib/doctor";
import { formatCurrency } from "@/lib/utils";

type RangeFilter = "this_month" | "last_30" | "last_month";

const RANGES: Array<{ key: RangeFilter; label: string }> = [
  { key: "this_month", label: "This Month" },
  { key: "last_30", label: "Last 30 Days" },
  { key: "last_month", label: "Last Month" },
];

/** নির্বাচিত range → { from, to } (Asia/Dhaka localDate)। */
function resolveRange(range: RangeFilter, today: string): { from: string; to: string } {
  if (range === "last_30") return { from: addDays(today, -29), to: today };
  if (range === "last_month") {
    const monthStart = `${today.slice(0, 7)}-01`;
    const previousMonthEnd = addDays(monthStart, -1);
    return { from: `${previousMonthEnd.slice(0, 7)}-01`, to: previousMonthEnd };
  }
  return { from: `${today.slice(0, 7)}-01`, to: today };
}

export default function OperatorPaymentsPage() {
  const { user } = useAuth();
  const today = dhakaToday();
  const [facilityId, setFacilityId] = useState("");
  const [range, setRange] = useState<RangeFilter>("this_month");
  const [page, setPage] = useState(1);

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

  const appointmentsQuery = useQuery({
    queryKey: ["operator-payments-appointments", activeFacilityId, from, to, page],
    queryFn: () =>
      operatorApi.appointments(activeFacilityId, { from, to, page, limit: 10 }),
    enabled: Boolean(activeFacilityId),
    retry: false,
  });

  // Pending-payment appointments — server-side status filter (pending)।
  const pendingQuery = useQuery({
    queryKey: ["operator-payments-pending", activeFacilityId, from, to],
    queryFn: () =>
      operatorApi.appointments(activeFacilityId, { status: "pending", from, to, limit: 1 }),
    enabled: Boolean(activeFacilityId),
    retry: false,
  });

  if (user && user.role !== "operator") {
    return <ErrorState message="This page is available to facility operators only." />;
  }

  const analytics = analyticsQuery.data?.data;
  const appointments = appointmentsQuery.data?.data ?? [];
  const total = appointmentsQuery.data?.total ?? 0;
  const limit = appointmentsQuery.data?.limit ?? 10;
  const pendingCount = pendingQuery.data?.total ?? null;
  const monthly = analytics?.monthly ?? [];
  const maxMonthly = Math.max(1, ...monthly.map((row) => row.total));

  const isLoading = facilitiesQuery.isLoading || analyticsQuery.isLoading;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
            Payments &amp; Revenue
          </h1>
          <p className="font-sans text-body-md text-on-surface-variant">
            {activeFacility?.name ?? "Facility"} • SSLCommerz verified ledger
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1">
            <span className="font-sans text-label-md text-on-surface-variant">Facility</span>
            <select
              value={activeFacilityId}
              onChange={(event) => {
                setFacilityId(event.target.value);
                setPage(1);
              }}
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
              onChange={(event) => {
                setRange(event.target.value as RangeFilter);
                setPage(1);
              }}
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
      </div>

      <div className="flex items-start gap-2 rounded-xl border border-mint-accent bg-soft-mint px-4 py-3">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-deep-teal" aria-hidden="true" />
        <span className="font-sans text-body-sm text-deep-teal">
          Payment statuses are verified automatically via SSLCommerz. Figures below show gross
          verified facility consultation payments, not net doctor payouts.
        </span>
      </div>

      {isLoading ? (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Skeleton className="h-28 rounded-xl" />
            <Skeleton className="h-28 rounded-xl" />
            <Skeleton className="h-28 rounded-xl" />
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
          description="Revenue figures appear once you have an active facility assignment."
        />
      ) : analyticsQuery.isError ? (
        <ErrorState
          message={getApiErrorMessage(analyticsQuery.error)}
          onRetry={() => void analyticsQuery.refetch()}
        />
      ) : (
        <>
          {/* KPI row */}
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="flex flex-col gap-1 rounded-xl border border-outline bg-surface p-5">
              <span className="font-sans text-body-sm text-on-surface-variant">
                Verified Facility Revenue
              </span>
              <p className="font-display text-headline-md tabular-nums text-deep-teal">
                {formatCurrency(analytics?.revenue ?? 0, analytics?.currency ?? "BDT")}
              </p>
              <span className="font-sans text-body-sm text-on-surface-variant">
                All-time server-verified total
              </span>
            </div>
            <div className="flex flex-col gap-1 rounded-xl border border-outline bg-surface p-5">
              <span className="font-sans text-body-sm text-on-surface-variant">
                Verified Transactions
              </span>
              <p className="font-display text-headline-md tabular-nums text-on-surface">
                {analytics?.paidAppointmentCount ?? 0}
              </p>
              <span className="font-sans text-body-sm text-on-surface-variant">
                Paid appointments (SSLCommerz)
              </span>
            </div>
            <div className="flex flex-col gap-1 rounded-xl border border-outline bg-surface p-5">
              <span className="font-sans text-body-sm text-on-surface-variant">
                Pending Payment Appointments
              </span>
              <p className="font-display text-headline-md tabular-nums text-on-surface">
                {pendingQuery.isLoading ? "—" : pendingQuery.isError ? "—" : pendingCount}
              </p>
              <span className="font-sans text-body-sm text-on-surface-variant">
                {pendingQuery.isError ? "Unavailable" : "Awaiting patient checkout"}
              </span>
            </div>
          </section>

          {/* Monthly verified revenue context */}
          <section className="flex flex-col gap-4 rounded-xl border border-outline bg-surface p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-title-md text-on-surface">
                  Monthly Appointment Volume
                </h2>
                <p className="font-sans text-body-sm text-on-surface-variant">
                  Server aggregate per month (Asia/Dhaka). This is appointment volume, not verified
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
                  const heightPercent = Math.round((row.total / maxMonthly) * 100);
                  return (
                    <div
                      key={row.month}
                      className="flex min-w-14 flex-1 flex-col items-center gap-1.5"
                    >
                      <span className="font-sans text-label-md tabular-nums text-on-surface">
                        {row.total}
                      </span>
                      <div className="flex h-28 w-full items-end">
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

            <p className="font-sans text-body-sm text-on-surface-variant">
              {monthly.length > 0
                ? `${formatMonthLabel(`${monthly[0].month}-01`)} – ${formatMonthLabel(
                    `${monthly[monthly.length - 1].month}-01`,
                  )}`
                : "No monthly range available"}
            </p>
          </section>

          {/* Appointment payment listing */}
          <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-title-md text-on-surface">
                  Facility Appointment Payments
                </h2>
                <p className="font-sans text-body-sm text-on-surface-variant">
                  {formatLocalDate(from, { year: true })} – {formatLocalDate(to, { year: true })}
                </p>
              </div>
              <span className="rounded-full border border-outline bg-background px-2.5 py-0.5 font-sans text-label-md text-on-surface-variant">
                {total} appointment{total === 1 ? "" : "s"}
              </span>
            </div>

            <div className="flex items-start gap-2 rounded-lg border border-outline bg-background px-3 py-2">
              <Wallet className="mt-0.5 h-4 w-4 shrink-0 text-on-surface-variant" aria-hidden="true" />
              <span className="font-sans text-body-sm text-on-surface-variant">
                Transaction-level payment records (gateway reference, payment method, receipt
                download) are not exposed to operators by the backend. Only appointment-level
                payment status is shown.
              </span>
            </div>

            {appointmentsQuery.isLoading ? (
              <div className="flex flex-col gap-2">
                <Skeleton className="h-16 w-full rounded-lg" />
                <Skeleton className="h-16 w-full rounded-lg" />
              </div>
            ) : appointmentsQuery.isError ? (
              <ErrorState
                message={getApiErrorMessage(appointmentsQuery.error)}
                onRetry={() => void appointmentsQuery.refetch()}
              />
            ) : appointments.length === 0 ? (
              <EmptyState
                title="No appointments in this range"
                description="Try a different date range or facility."
              />
            ) : (
              <>
                {/* Desktop table */}
                <div className="hidden overflow-x-auto lg:block">
                  <table className="w-full border-collapse text-left">
                    <thead className="border-b border-outline bg-background">
                      <tr>
                        <th className="px-4 py-3 font-sans text-label-md text-on-surface-variant">
                          Appointment
                        </th>
                        <th className="px-4 py-3 font-sans text-label-md text-on-surface-variant">
                          Doctor
                        </th>
                        <th className="px-4 py-3 font-sans text-label-md text-on-surface-variant">
                          Date &amp; Time
                        </th>
                        <th className="px-4 py-3 font-sans text-label-md text-on-surface-variant">
                          Fee
                        </th>
                        <th className="px-4 py-3 font-sans text-label-md text-on-surface-variant">
                          Payment
                        </th>
                        <th className="px-4 py-3 font-sans text-label-md text-on-surface-variant">
                          Status
                        </th>
                        <th className="px-4 py-3 text-right font-sans text-label-md text-on-surface-variant">
                          Action
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline">
                      {appointments.map((appointment) => (
                        <tr key={appointment.id}>
                          <td className="px-4 py-3 font-sans text-label-md tabular-nums text-primary">
                            {appointment.bookingReference}
                          </td>
                          <td className="px-4 py-3 font-sans text-body-sm text-on-surface">
                            {appointment.doctorName}
                          </td>
                          <td className="px-4 py-3 font-sans text-body-sm tabular-nums text-on-surface">
                            {formatLocalDate(appointment.localDate, { weekday: true })} •{" "}
                            {formatSlotTime(appointment.start)}
                          </td>
                          <td className="px-4 py-3 font-sans text-body-sm tabular-nums text-on-surface">
                            {formatCurrency(appointment.fee)}
                          </td>
                          <td className="px-4 py-3">
                            <PatientStatusPill
                              label={
                                appointment.paymentStatus
                                  ? getPaymentStatusLabel(appointment.paymentStatus)
                                  : "No record"
                              }
                              tone={paymentTone(appointment.paymentStatus)}
                            />
                          </td>
                          <td className="px-4 py-3">
                            <PatientStatusPill
                              label={getAppointmentStatusLabel(appointment.status)}
                              tone={appointmentTone(appointment.status)}
                            />
                          </td>
                          <td className="px-4 py-3 text-right">
                            <Link
                              href={`/dashboard/operator/appointments/${appointment.id}?facilityId=${activeFacilityId}`}
                              className="inline-flex whitespace-nowrap rounded-full bg-deep-teal px-4 py-1.5 font-sans text-label-md text-on-primary transition-colors hover:bg-primary"
                            >
                              View Details
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile cards */}
                <div className="flex flex-col gap-3 lg:hidden">
                  {appointments.map((appointment) => (
                    <article
                      key={appointment.id}
                      className="flex flex-col gap-2 rounded-xl border border-outline bg-background p-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-sans text-label-md tabular-nums text-primary">
                          {appointment.bookingReference}
                        </span>
                        <PatientStatusPill
                          label={
                            appointment.paymentStatus
                              ? getPaymentStatusLabel(appointment.paymentStatus)
                              : "No record"
                          }
                          tone={paymentTone(appointment.paymentStatus)}
                        />
                      </div>
                      <span className="font-sans text-body-sm text-on-surface">
                        {appointment.doctorName}
                      </span>
                      <span className="font-sans text-body-sm tabular-nums text-on-surface-variant">
                        {formatLocalDate(appointment.localDate, { weekday: true })} •{" "}
                        {formatSlotTime(appointment.start)} • {formatCurrency(appointment.fee)}
                      </span>
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <PatientStatusPill
                          label={getAppointmentStatusLabel(appointment.status)}
                          tone={appointmentTone(appointment.status)}
                        />
                        <Link
                          href={`/dashboard/operator/appointments/${appointment.id}?facilityId=${activeFacilityId}`}
                          className="rounded-full bg-deep-teal px-4 py-1.5 font-sans text-label-md text-on-primary"
                        >
                          Details
                        </Link>
                      </div>
                    </article>
                  ))}
                </div>

                <Pagination page={page} limit={limit} total={total} onPageChange={setPage} />
              </>
            )}
          </section>
        </>
      )}
    </div>
  );
}
