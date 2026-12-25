"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Info, Search } from "lucide-react";

import { PatientStatusPill, appointmentTone } from "@/components/patient/patient-ui";
import { Pagination } from "@/components/ui/pagination";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { adminAppointmentsApi, adminTransactionsApi } from "@/lib/api/admin";
import { adminFacilitiesApi } from "@/lib/api/facilities";
import { useAuth } from "@/lib/auth/session";
import { adminAppointmentStatusLabel, consultationModeLabel, paymentStatusLabel } from "@/lib/admin";
import { formatLocalDate, formatSlotTime } from "@/lib/booking";
import { formatCurrency } from "@/lib/utils";

type StatusFilter = "all" | "pending" | "confirmed" | "in_progress" | "completed" | "cancelled";

const STATUS_FILTERS: Array<{ key: StatusFilter; label: string }> = [
  { key: "all", label: "All" },
  { key: "pending", label: "Pending" },
  { key: "confirmed", label: "Confirmed" },
  { key: "in_progress", label: "In Progress" },
  { key: "completed", label: "Completed" },
  { key: "cancelled", label: "Cancelled" },
];

export default function AdminAppointmentsPage() {
  const { user } = useAuth();
  const [status, setStatus] = useState<StatusFilter>("all");
  const [search, setSearch] = useState("");
  const [facilityFilter, setFacilityFilter] = useState("all");
  const [modeFilter, setModeFilter] = useState("all");
  const [page, setPage] = useState(1);

  const appointmentsQuery = useQuery({
    queryKey: ["admin-appointments", status, page],
    queryFn: () =>
      adminAppointmentsApi.list({
        page,
        limit: 10,
        ...(status === "all" ? {} : { status }),
      }),
    enabled: user?.role === "admin",
  });

  const facilitiesQuery = useQuery({
    queryKey: ["admin-facilities-for-appointments"],
    queryFn: () => adminFacilitiesApi.list({ limit: 50 }),
    enabled: user?.role === "admin",
    retry: false,
  });

  // Payment status দেখানোর জন্য transaction list (bookingReference → paymentStatus)।
  const transactionsQuery = useQuery({
    queryKey: ["admin-transactions-for-appointments"],
    queryFn: () => adminTransactionsApi.list({ limit: 50 }),
    enabled: user?.role === "admin",
    retry: false,
  });

  const facilityNames = useMemo(() => {
    const map = new Map<string, string>();
    for (const facility of facilitiesQuery.data?.data ?? []) map.set(facility.id, facility.name);
    return map;
  }, [facilitiesQuery.data]);

  const paymentByBookingRef = useMemo(() => {
    const map = new Map<string, string>();
    for (const transaction of transactionsQuery.data?.data ?? []) {
      if (transaction.bookingReference && transaction.paymentStatus) {
        map.set(transaction.bookingReference, transaction.paymentStatus);
      }
    }
    return map;
  }, [transactionsQuery.data]);

  if (user && user.role !== "admin") {
    return <ErrorState message="This page is available to administrators only." />;
  }

  const allAppointments = appointmentsQuery.data?.data ?? [];
  const total = appointmentsQuery.data?.total ?? 0;
  const limit = appointmentsQuery.data?.limit ?? 10;

  // Backend appointment list শুধু status filter দেয় — বাকি filter current page-এ।
  const appointments = allAppointments
    .filter((appointment) =>
      facilityFilter === "all" ? true : appointment.facilityId === facilityFilter,
    )
    .filter((appointment) => (modeFilter === "all" ? true : appointment.mode === modeFilter))
    .filter((appointment) => {
      const needle = search.trim().toLowerCase();
      if (!needle) return true;
      return (
        appointment.bookingReference.toLowerCase().includes(needle) ||
        appointment.doctorName.toLowerCase().includes(needle) ||
        appointment.clinic.toLowerCase().includes(needle)
      );
    });

  const hasClientFilters = facilityFilter !== "all" || modeFilter !== "all" || search.trim() !== "";

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
          Appointment Management
        </h1>
        <p className="font-sans text-body-md text-on-surface-variant">
          {appointmentsQuery.isLoading
            ? "Loading appointments…"
            : appointmentsQuery.isError
              ? "Appointments unavailable"
              : `${total} appointment${total === 1 ? "" : "s"} system-wide`}
        </p>
      </div>

      <div className="flex items-start gap-2 rounded-xl border border-mint-accent bg-soft-mint px-4 py-3">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-deep-teal" aria-hidden="true" />
        <span className="font-sans text-body-sm text-deep-teal">
          Metadata view only — clinical notes, prescriptions and patient medical records are
          restricted to the treating doctor and patient.
        </span>
      </div>

      <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-4">
        <div className="flex items-center gap-1 overflow-x-auto" role="tablist" aria-label="Filter by appointment status">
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
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <label className="relative w-full lg:flex-1">
            <span className="sr-only">Search appointments</span>
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-on-surface-variant"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search reference, doctor or clinic..."
              className="w-full rounded-full border border-outline bg-background py-1.5 pl-9 pr-4 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </label>
          <label className="flex flex-col gap-1 lg:w-56">
            <span className="sr-only">Filter by facility</span>
            <select
              value={facilityFilter}
              onChange={(event) => setFacilityFilter(event.target.value)}
              className="rounded-full border border-outline bg-background px-4 py-1.5 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
            >
              <option value="all">All facilities</option>
              {(facilitiesQuery.data?.data ?? []).map((facility) => (
                <option key={facility.id} value={facility.id}>
                  {facility.name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 lg:w-44">
            <span className="sr-only">Filter by consultation mode</span>
            <select
              value={modeFilter}
              onChange={(event) => setModeFilter(event.target.value)}
              className="rounded-full border border-outline bg-background px-4 py-1.5 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
            >
              <option value="all">All modes</option>
              <option value="online">Online Video</option>
              <option value="in_person">In-person Visit</option>
            </select>
          </label>
        </div>
        {hasClientFilters ? (
          <span className="font-sans text-label-sm text-on-surface-variant">
            Search, facility and mode filters apply to the current page only.
          </span>
        ) : null}
      </section>

      {appointmentsQuery.isLoading ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-20 w-full rounded-xl" />
          <Skeleton className="h-20 w-full rounded-xl" />
        </div>
      ) : appointmentsQuery.isError ? (
        <ErrorState
          message={getApiErrorMessage(appointmentsQuery.error)}
          onRetry={() => void appointmentsQuery.refetch()}
        />
      ) : appointments.length === 0 ? (
        <EmptyState
          title="No appointments found"
          description="Try a different status filter or search term."
        />
      ) : (
        <>
          {/* Desktop table */}
          <section className="hidden overflow-hidden rounded-xl border border-outline bg-surface lg:block">
            <table className="w-full border-collapse text-left">
              <thead className="border-b border-outline bg-background">
                <tr>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Booking Ref</th>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Doctor &amp; Facility</th>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Date &amp; Slot</th>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Mode</th>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Fee</th>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Status</th>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Payment</th>
                  <th className="px-5 py-3 text-right font-sans text-label-md text-on-surface-variant">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline">
                {appointments.map((appointment) => {
                  const paymentStatus = paymentByBookingRef.get(appointment.bookingReference) ?? null;
                  return (
                    <tr key={appointment.id}>
                      <td className="px-5 py-4 font-sans text-label-md tabular-nums text-primary">
                        {appointment.bookingReference}
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex flex-col">
                          <span className="font-sans text-body-sm text-on-surface">
                            {appointment.doctorName}
                          </span>
                          <span className="font-sans text-body-sm text-on-surface-variant">
                            {appointment.facilityId
                              ? (facilityNames.get(appointment.facilityId) ?? appointment.clinic)
                              : appointment.clinic}
                          </span>
                        </div>
                      </td>
                      <td className="px-5 py-4 font-sans text-body-sm tabular-nums text-on-surface">
                        {formatLocalDate(appointment.localDate, { weekday: true, year: true })} •{" "}
                        {formatSlotTime(appointment.start)}
                      </td>
                      <td className="px-5 py-4 font-sans text-body-sm text-on-surface">
                        {consultationModeLabel(appointment.mode)}
                      </td>
                      <td className="px-5 py-4 font-sans text-body-sm tabular-nums text-on-surface">
                        {formatCurrency(appointment.fee)}
                      </td>
                      <td className="px-5 py-4">
                        <PatientStatusPill
                          label={adminAppointmentStatusLabel(appointment.status)}
                          tone={appointmentTone(appointment.status)}
                        />
                      </td>
                      <td className="px-5 py-4">
                        <PatientStatusPill
                          label={paymentStatusLabel(paymentStatus)}
                          tone={
                            paymentStatus === "paid"
                              ? "success"
                              : paymentStatus === "failed" || paymentStatus === "cancelled"
                                ? "danger"
                                : "muted"
                          }
                        />
                      </td>
                      <td className="px-5 py-4 text-right">
                        <Link
                          href={`/dashboard/admin/appointments/${appointment.id}`}
                          className="inline-flex whitespace-nowrap rounded-full bg-deep-teal px-4 py-1.5 font-sans text-label-md text-on-primary transition-colors hover:bg-primary"
                        >
                          View
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>

          {/* Mobile cards */}
          <div className="flex flex-col gap-3 lg:hidden">
            {appointments.map((appointment) => {
              const paymentStatus = paymentByBookingRef.get(appointment.bookingReference) ?? null;
              return (
                <article
                  key={appointment.id}
                  className="flex flex-col gap-2 rounded-xl border border-outline bg-surface p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-sans text-label-md tabular-nums text-primary">
                      {appointment.bookingReference}
                    </span>
                    <PatientStatusPill
                      label={adminAppointmentStatusLabel(appointment.status)}
                      tone={appointmentTone(appointment.status)}
                    />
                  </div>
                  <span className="font-sans text-body-sm text-on-surface">
                    {appointment.doctorName}
                  </span>
                  <span className="font-sans text-body-sm text-on-surface-variant">
                    {appointment.facilityId
                      ? (facilityNames.get(appointment.facilityId) ?? appointment.clinic)
                      : appointment.clinic}
                  </span>
                  <span className="font-sans text-body-sm tabular-nums text-on-surface-variant">
                    {formatLocalDate(appointment.localDate, { weekday: true })} •{" "}
                    {formatSlotTime(appointment.start)} • {formatCurrency(appointment.fee)}
                  </span>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <PatientStatusPill
                      label={paymentStatusLabel(paymentStatus)}
                      tone={
                        paymentStatus === "paid"
                          ? "success"
                          : paymentStatus === "failed" || paymentStatus === "cancelled"
                            ? "danger"
                            : "muted"
                      }
                    />
                    <Link
                      href={`/dashboard/admin/appointments/${appointment.id}`}
                      className="rounded-full bg-deep-teal px-4 py-1.5 font-sans text-label-md text-on-primary"
                    >
                      View
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>

          <Pagination page={page} limit={limit} total={total} onPageChange={setPage} />
        </>
      )}
    </div>
  );
}
