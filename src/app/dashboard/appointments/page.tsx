"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { Search } from "lucide-react";

import {
  PatientAvatar,
  PatientStatusPill,
  appointmentTone,
  paymentTone,
} from "@/components/patient/patient-ui";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Pagination } from "@/components/ui/pagination";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { appointmentsApi, paymentsApi } from "@/lib/api/appointments";
import type { Appointment } from "@/lib/api/types";
import {
  formatLocalDate,
  formatSlotTime,
  getAppointmentStatusLabel,
  getPaymentStatusLabel,
} from "@/lib/booking";
import { formatCurrency } from "@/lib/utils";
import { useNow } from "@/lib/use-now";

type StatusFilter = "all" | "upcoming" | "pending" | "completed" | "cancelled";

const FILTERS: Array<{ key: StatusFilter; label: string }> = [
  { key: "all", label: "All" },
  { key: "upcoming", label: "Upcoming" },
  { key: "pending", label: "Pending" },
  { key: "completed", label: "Completed" },
  { key: "cancelled", label: "Cancelled" },
];

/** Backend status filter — upcoming মানে confirmed/in_progress (server-side status enum)। */
function serverStatusFor(filter: StatusFilter): string | undefined {
  if (filter === "pending") return "pending";
  if (filter === "completed") return "completed";
  if (filter === "cancelled") return "cancelled";
  return undefined;
}

export default function PatientAppointmentsPage() {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [search, setSearch] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [page, setPage] = useState(1);
  const [cancelTarget, setCancelTarget] = useState<Appointment | null>(null);

  const appointmentsQuery = useQuery({
    queryKey: ["patient-appointments", filter, page],
    queryFn: () =>
      appointmentsApi.mine({
        page,
        limit: 10,
        ...(serverStatusFor(filter) ? { status: serverStatusFor(filter) } : {}),
      }),
  });

  const paymentsQuery = useQuery({
    queryKey: ["patient-payments", "all"],
    queryFn: () => paymentsApi.me({ limit: 50 }),
  });

  const paymentByAppointment = useMemo(() => {
    const map = new Map<string, { paymentStatus: string; tranId: string }>();
    for (const payment of paymentsQuery.data?.data ?? []) {
      map.set(payment.appointmentId, {
        paymentStatus: payment.paymentStatus,
        tranId: payment.tranId,
      });
    }
    return map;
  }, [paymentsQuery.data]);

  const cancelMutation = useMutation({
    mutationFn: (appointmentId: string) => appointmentsApi.cancel(appointmentId),
    onSuccess: () => {
      toast.success("Appointment cancelled.");
      setCancelTarget(null);
      void queryClient.invalidateQueries({ queryKey: ["patient-appointments"] });
      void queryClient.invalidateQueries({ queryKey: ["patient-payments"] });
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error));
    },
  });

  const allAppointments = appointmentsQuery.data?.data ?? [];
  // Render-এ `Date.now()` impure; তাই external store hook থেকে সময় নেওয়া হয়।
  const now = useNow();

  const visibleAppointments = allAppointments.filter((appointment) => {
    if (filter === "upcoming") {
      const isUpcomingStatus = ["confirmed", "in_progress"].includes(appointment.status);
      if (!isUpcomingStatus || new Date(appointment.startAt).getTime() < now) return false;
    }
    if (dateFilter && appointment.localDate !== dateFilter) return false;
    if (search.trim()) {
      const needle = search.trim().toLowerCase();
      const haystack = `${appointment.doctorName} ${appointment.bookingReference} ${appointment.clinic}`.toLowerCase();
      if (!haystack.includes(needle)) return false;
    }
    return true;
  });

  const total = appointmentsQuery.data?.total ?? 0;
  const limit = appointmentsQuery.data?.limit ?? 10;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
          My Appointments
        </h1>
        <p className="font-sans text-body-md text-on-surface-variant">
          Manage upcoming visits, view server-verified payment statuses, and reschedule or cancel
          eligible bookings.
        </p>
      </div>

      {/* Filters */}
      <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-4 lg:flex-row lg:flex-wrap lg:items-center lg:justify-between">
        <div
          className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0"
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
                className={`shrink-0 rounded-full px-4 py-2 font-sans text-label-md transition-colors ${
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

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-on-surface-variant"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search doctor or ref..."
              aria-label="Search appointments"
              className="w-full rounded-full border border-outline bg-background py-2 pl-9 pr-4 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary sm:w-56"
            />
          </div>
          <input
            type="date"
            value={dateFilter}
            onChange={(event) => setDateFilter(event.target.value)}
            aria-label="Filter by date"
            className="rounded-full border border-outline bg-background px-4 py-2 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>
      </section>

      {appointmentsQuery.isLoading ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-24 w-full rounded-xl" />
        </div>
      ) : appointmentsQuery.isError ? (
        <ErrorState
          message={getApiErrorMessage(appointmentsQuery.error)}
          onRetry={() => void appointmentsQuery.refetch()}
        />
      ) : visibleAppointments.length === 0 ? (
        <EmptyState
          title="No appointments found"
          description="Try a different filter or book a new consultation with a verified specialist."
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
          <section className="hidden overflow-hidden rounded-xl border border-outline bg-surface shadow-soft lg:block">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-outline bg-background">
                    <th className="px-5 py-3.5 font-sans text-label-md uppercase tracking-wider text-on-surface-variant">
                      Doctor &amp; Facility
                    </th>
                    <th className="px-5 py-3.5 font-sans text-label-md uppercase tracking-wider text-on-surface-variant">
                      Date &amp; Time
                    </th>
                    <th className="px-5 py-3.5 font-sans text-label-md uppercase tracking-wider text-on-surface-variant">
                      Fee
                    </th>
                    <th className="px-5 py-3.5 font-sans text-label-md uppercase tracking-wider text-on-surface-variant">
                      Appointment
                    </th>
                    <th className="px-5 py-3.5 font-sans text-label-md uppercase tracking-wider text-on-surface-variant">
                      Payment
                    </th>
                    <th className="px-5 py-3.5 text-right font-sans text-label-md uppercase tracking-wider text-on-surface-variant">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline">
                  {visibleAppointments.map((appointment) => {
                    const payment = paymentByAppointment.get(appointment.id);
                    const canCancel = appointment.status === "pending";
                    const canReschedule = ["pending", "confirmed"].includes(appointment.status);
                    const canRetryPayment =
                      appointment.status === "pending" &&
                      (!payment || ["failed", "cancelled", "expired"].includes(payment.paymentStatus));
                    return (
                      <tr key={appointment.id} className="transition-colors hover:bg-background/60">
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            <PatientAvatar name={appointment.doctorName} size="sm" />
                            <div className="flex min-w-0 flex-col">
                              <span className="truncate font-display text-title-md text-on-surface">
                                {appointment.doctorName}
                              </span>
                              <span className="truncate font-sans text-body-sm text-on-surface-variant">
                                {appointment.clinic}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex flex-col">
                            <span className="font-sans text-label-lg tabular-nums text-on-surface">
                              {formatLocalDate(appointment.localDate, { year: true })}
                            </span>
                            <span className="font-sans text-body-sm tabular-nums text-on-surface-variant">
                              {formatSlotTime(appointment.start)} • {appointment.bookingReference}
                            </span>
                          </div>
                        </td>
                        <td className="px-5 py-4">
                          <span className="font-display text-title-md tabular-nums text-on-surface">
                            {formatCurrency(appointment.fee)}
                          </span>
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
                              payment
                                ? getPaymentStatusLabel(payment.paymentStatus)
                                : "No payment record"
                            }
                            tone={payment ? paymentTone(payment.paymentStatus) : "muted"}
                          />
                        </td>
                        <td className="px-5 py-4 text-right">
                          <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                            <Link
                              href={`/dashboard/appointments/${appointment.id}`}
                              className="rounded-full bg-deep-teal px-4 py-1.5 font-sans text-label-md text-on-primary transition-colors hover:bg-primary"
                            >
                              Details
                            </Link>
                            {canReschedule ? (
                              <Link
                                href={`/dashboard/appointments/${appointment.id}/reschedule`}
                                className="rounded-full border border-outline px-4 py-1.5 font-sans text-label-md text-on-surface transition-colors hover:bg-surface-container"
                              >
                                Reschedule
                              </Link>
                            ) : null}
                            {canRetryPayment ? (
                              <Link
                                href={`/appointments/${appointment.id}`}
                                className="rounded-full border border-outline px-4 py-1.5 font-sans text-label-md text-on-surface transition-colors hover:bg-surface-container"
                              >
                                Retry Payment
                              </Link>
                            ) : null}
                            {canCancel ? (
                              <button
                                type="button"
                                onClick={() => setCancelTarget(appointment)}
                                className="rounded-full border border-error/30 px-4 py-1.5 font-sans text-label-md text-error transition-colors hover:bg-error/10"
                              >
                                Cancel
                              </button>
                            ) : null}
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
            {visibleAppointments.map((appointment) => {
              const payment = paymentByAppointment.get(appointment.id);
              const canCancel = appointment.status === "pending";
              const canReschedule = ["pending", "confirmed"].includes(appointment.status);
              const canRetryPayment =
                appointment.status === "pending" &&
                (!payment || ["failed", "cancelled", "expired"].includes(payment.paymentStatus));
              return (
                <article
                  key={appointment.id}
                  className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <PatientStatusPill
                      label={getAppointmentStatusLabel(appointment.status)}
                      tone={appointmentTone(appointment.status)}
                    />
                    <PatientStatusPill
                      label={
                        payment ? getPaymentStatusLabel(payment.paymentStatus) : "No payment record"
                      }
                      tone={payment ? paymentTone(payment.paymentStatus) : "muted"}
                    />
                  </div>
                  <div className="flex items-center gap-3">
                    <PatientAvatar name={appointment.doctorName} />
                    <div className="flex min-w-0 flex-col">
                      <span className="truncate font-display text-title-md text-on-surface">
                        {appointment.doctorName}
                      </span>
                      <span className="truncate font-sans text-body-sm text-on-surface-variant">
                        {appointment.clinic} • {formatCurrency(appointment.fee)}
                      </span>
                      <span className="font-sans text-label-md tabular-nums text-deep-teal">
                        {formatLocalDate(appointment.localDate, { year: true })} •{" "}
                        {formatSlotTime(appointment.start)}
                      </span>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 border-t border-outline pt-3">
                    <Link
                      href={`/dashboard/appointments/${appointment.id}`}
                      className="rounded-full bg-deep-teal py-2 text-center font-sans text-label-md text-on-primary"
                    >
                      View Details
                    </Link>
                    {canReschedule ? (
                      <Link
                        href={`/dashboard/appointments/${appointment.id}/reschedule`}
                        className="rounded-full border border-outline py-2 text-center font-sans text-label-md text-on-surface"
                      >
                        Reschedule
                      </Link>
                    ) : canRetryPayment ? (
                      <Link
                        href={`/appointments/${appointment.id}`}
                        className="rounded-full border border-outline py-2 text-center font-sans text-label-md text-on-surface"
                      >
                        Retry Payment
                      </Link>
                    ) : null}
                    {canCancel ? (
                      <button
                        type="button"
                        onClick={() => setCancelTarget(appointment)}
                        className="col-span-2 rounded-full border border-error/30 py-2 text-center font-sans text-label-md text-error"
                      >
                        Cancel Appointment
                      </button>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>

          <Pagination page={page} limit={limit} total={total} onPageChange={setPage} />
        </>
      )}

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        onOpenChange={(open) => {
          if (!open) setCancelTarget(null);
        }}
        title="Cancel this appointment?"
        description={
          cancelTarget
            ? `Cancelling ${cancelTarget.bookingReference} releases your ${formatSlotTime(cancelTarget.start)} slot with ${cancelTarget.doctorName}. This action cannot be undone.`
            : ""
        }
        confirmLabel="Confirm Cancel"
        cancelLabel="Keep Appointment"
        destructive
        isPending={cancelMutation.isPending}
        onConfirm={() => {
          if (cancelTarget) cancelMutation.mutate(cancelTarget.id);
        }}
      />
    </div>
  );
}
