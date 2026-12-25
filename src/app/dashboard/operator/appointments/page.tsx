"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";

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
import { dhakaToday } from "@/lib/doctor";

type StatusFilter = "all" | "today" | "pending" | "confirmed" | "in_progress" | "completed" | "cancelled";

const FILTERS: Array<{ key: StatusFilter; label: string }> = [
  { key: "all", label: "All" },
  { key: "today", label: "Today" },
  { key: "pending", label: "Pending" },
  { key: "confirmed", label: "Confirmed" },
  { key: "in_progress", label: "In Progress" },
  { key: "completed", label: "Completed" },
  { key: "cancelled", label: "Cancelled" },
];

export default function OperatorAppointmentsPage() {
  const { user } = useAuth();
  const today = dhakaToday();
  const [facilityId, setFacilityId] = useState("");
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const facilitiesQuery = useQuery({
    queryKey: ["operator-facilities"],
    queryFn: () => operatorFacilitiesApi.list(),
    enabled: user?.role === "operator",
  });

  const facilities = useMemo(() => facilitiesQuery.data?.data ?? [], [facilitiesQuery.data]);
  const activeFacilityId = facilityId || facilities[0]?.id || "";

  const appointmentsQuery = useQuery({
    queryKey: ["operator-appointments", activeFacilityId, filter, search, page],
    queryFn: () =>
      operatorApi.appointments(activeFacilityId, {
        page,
        limit: 10,
        ...(filter === "today"
          ? { localDate: today }
          : filter !== "all"
            ? { status: filter }
            : {}),
        ...(search.trim() ? { search: search.trim() } : {}),
      }),
    enabled: Boolean(activeFacilityId),
  });

  if (user && user.role !== "operator") {
    return <ErrorState message="This page is available to facility operators only." />;
  }

  const appointments = appointmentsQuery.data?.data ?? [];
  const total = appointmentsQuery.data?.total ?? 0;
  const limit = appointmentsQuery.data?.limit ?? 10;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
            Appointment Management
          </h1>
          <p className="font-sans text-body-md text-on-surface-variant">
            {facilities.find((item) => item.id === activeFacilityId)?.name ?? "Facility"} • Scoped
            to assigned facility
          </p>
        </div>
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
      </div>

      {/* Filters */}
      <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-4 lg:flex-row lg:items-center lg:justify-between">
        <div
          className="flex items-center gap-1 overflow-x-auto"
          role="tablist"
          aria-label="Filter appointments by status"
        >
          {FILTERS.map((item) => {
            const active = filter === item.key;
            return (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setFilter(item.key);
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
        <label className="relative w-full lg:w-64">
          <span className="sr-only">Search appointments</span>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-on-surface-variant"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="Search reference or doctor..."
            className="w-full rounded-full border border-outline bg-background py-1.5 pl-9 pr-4 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </label>
      </section>

      {facilitiesQuery.isLoading || appointmentsQuery.isLoading ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-16 w-full rounded-xl" />
        </div>
      ) : facilitiesQuery.isError ? (
        <ErrorState
          message={getApiErrorMessage(facilitiesQuery.error)}
          onRetry={() => void facilitiesQuery.refetch()}
        />
      ) : facilities.length === 0 ? (
        <EmptyState
          title="No assigned facilities"
          description="Appointments appear once you have an active facility assignment."
        />
      ) : appointmentsQuery.isError ? (
        <ErrorState
          message={getApiErrorMessage(appointmentsQuery.error)}
          onRetry={() => void appointmentsQuery.refetch()}
        />
      ) : appointments.length === 0 ? (
        <EmptyState
          title="No appointments found"
          description="Try a different filter or search term."
        />
      ) : (
        <>
          {/* Desktop table */}
          <section className="hidden overflow-hidden rounded-xl border border-outline bg-surface lg:block">
            <table className="w-full border-collapse text-left">
              <thead className="border-b border-outline bg-background">
                <tr>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Reference</th>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Doctor</th>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Date &amp; Time</th>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Mode</th>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Status</th>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Payment</th>
                  <th className="px-5 py-3 text-right font-sans text-label-md text-on-surface-variant">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline">
                {appointments.map((appointment) => (
                  <tr key={appointment.id}>
                    <td className="px-5 py-4">
                      <div className="flex flex-col">
                        <span className="font-sans text-label-lg tabular-nums text-on-surface">
                          {appointment.bookingReference}
                        </span>
                        <span className="font-sans text-body-sm text-on-surface-variant">
                          {appointment.reason ?? "No reason provided"}
                        </span>
                      </div>
                    </td>
                    <td className="px-5 py-4 font-sans text-body-sm text-on-surface">
                      {appointment.doctorName}
                    </td>
                    <td className="px-5 py-4 font-sans text-body-sm tabular-nums text-on-surface">
                      {formatLocalDate(appointment.localDate, { weekday: true, year: true })} •{" "}
                      {formatSlotTime(appointment.start)}
                    </td>
                    <td className="px-5 py-4 font-sans text-body-sm text-on-surface">
                      {appointment.mode === "online" ? "Online" : "In-person"}
                    </td>
                    <td className="px-5 py-4">
                      <PatientStatusPill
                        label={getAppointmentStatusLabel(appointment.status)}
                        tone={appointmentTone(appointment.status)}
                      />
                    </td>
                    <td className="px-5 py-4">
                      <PatientStatusPill
                        label={
                          appointment.paymentStatus
                            ? getPaymentStatusLabel(appointment.paymentStatus)
                            : "No record"
                        }
                        tone={paymentTone(appointment.paymentStatus)}
                      />
                    </td>
                    <td className="px-5 py-4 text-right">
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
          </section>

          {/* Mobile cards */}
          <div className="flex flex-col gap-3 lg:hidden">
            {appointments.map((appointment) => (
              <article
                key={appointment.id}
                className="flex flex-col gap-2 rounded-xl border border-outline bg-surface p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-sans text-label-md tabular-nums text-primary">
                    {appointment.bookingReference}
                  </span>
                  <PatientStatusPill
                    label={getAppointmentStatusLabel(appointment.status)}
                    tone={appointmentTone(appointment.status)}
                  />
                </div>
                <span className="font-sans text-body-sm text-on-surface">
                  {appointment.doctorName}
                </span>
                <span className="font-sans text-body-sm tabular-nums text-on-surface-variant">
                  {formatLocalDate(appointment.localDate, { weekday: true })} •{" "}
                  {formatSlotTime(appointment.start)} •{" "}
                  {appointment.mode === "online" ? "Online" : "In-person"}
                </span>
                <div className="flex items-center justify-between gap-2 pt-1">
                  <PatientStatusPill
                    label={
                      appointment.paymentStatus
                        ? getPaymentStatusLabel(appointment.paymentStatus)
                        : "No payment record"
                    }
                    tone={paymentTone(appointment.paymentStatus)}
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
    </div>
  );
}
