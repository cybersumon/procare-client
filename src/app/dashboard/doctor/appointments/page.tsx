"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { Search } from "lucide-react";

import { PatientStatusPill, appointmentTone } from "@/components/patient/patient-ui";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Pagination } from "@/components/ui/pagination";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { doctorApi } from "@/lib/api/doctor";
import type { Appointment } from "@/lib/api/types";
import {
  formatLocalDate,
  formatSlotTime,
  getAppointmentStatusLabel,
} from "@/lib/booking";
import { dhakaToday, nextDoctorStatus } from "@/lib/doctor";

type TabKey = "all" | "today" | "upcoming" | "pending" | "completed";

const TABS: Array<{ key: TabKey; label: string }> = [
  { key: "all", label: "All" },
  { key: "today", label: "Today" },
  { key: "upcoming", label: "Upcoming" },
  { key: "pending", label: "Pending" },
  { key: "completed", label: "Completed" },
];

/** Backend status filter — শুধু server-supported enum পাঠাই। */
function serverStatusFor(tab: TabKey): string | undefined {
  if (tab === "pending") return "pending";
  if (tab === "completed") return "completed";
  return undefined;
}

export default function DoctorAppointmentsPage() {
  const queryClient = useQueryClient();
  const today = dhakaToday();
  const [tab, setTab] = useState<TabKey>("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [statusTarget, setStatusTarget] = useState<{
    appointment: Appointment;
    next: { status: "in_progress" | "completed"; label: string };
  } | null>(null);

  const queueQuery = useQuery({
    queryKey: ["doctor-queue", tab, page],
    queryFn: () =>
      doctorApi.queue({
        page,
        limit: 10,
        ...(serverStatusFor(tab) ? { status: serverStatusFor(tab) } : {}),
      }),
  });

  const statusMutation = useMutation({
    mutationFn: (input: { id: string; status: "in_progress" | "completed" }) =>
      doctorApi.updateAppointmentStatus(input.id, { status: input.status }),
    onSuccess: () => {
      toast.success("Appointment status updated.");
      setStatusTarget(null);
      void queryClient.invalidateQueries({ queryKey: ["doctor-queue"] });
      void queryClient.invalidateQueries({ queryKey: ["doctor-analytics"] });
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  });

  const appointments = useMemo(() => queueQuery.data?.data ?? [], [queueQuery.data]);

  const visible = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return appointments.filter((appointment) => {
      if (tab === "today" && appointment.localDate !== today) return false;
      if (tab === "upcoming") {
        if (!["pending", "confirmed", "in_progress"].includes(appointment.status)) return false;
        if (appointment.localDate <= today) return false;
      }
      if (needle) {
        const haystack = `${appointment.bookingReference} ${appointment.clinic} ${appointment.reason ?? ""} ${appointment.patientId}`.toLowerCase();
        if (!haystack.includes(needle)) return false;
      }
      return true;
    });
  }, [appointments, tab, search, today]);

  const total = queueQuery.data?.total ?? 0;
  const limit = queueQuery.data?.limit ?? 10;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <span className="font-sans text-label-md uppercase tracking-wider text-primary">
            Authorized Clinical Queue
          </span>
          <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
            Appointments
          </h1>
        </div>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <label className="relative flex-1 sm:w-64 sm:flex-none">
            <span className="sr-only">Search appointments</span>
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-on-surface-variant"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search reference or clinic..."
              className="w-full rounded-full border border-outline bg-surface py-2 pl-9 pr-4 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </label>
        </div>
      </div>

      {/* Status tabs */}
      <div
        className="flex w-fit max-w-full items-center gap-1 overflow-x-auto rounded-full border border-outline bg-surface p-1"
        role="tablist"
        aria-label="Filter appointments"
      >
        {TABS.map((item) => {
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setTab(item.key);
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

      {queueQuery.isLoading ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-16 w-full rounded-xl" />
        </div>
      ) : queueQuery.isError ? (
        <ErrorState
          message={getApiErrorMessage(queueQuery.error)}
          onRetry={() => void queueQuery.refetch()}
        />
      ) : visible.length === 0 ? (
        <EmptyState
          title="No appointments found"
          description="Appointments assigned to you will appear here."
        />
      ) : (
        <>
          {/* Desktop table */}
          <section className="hidden overflow-hidden rounded-xl border border-outline bg-surface lg:block">
            <table className="w-full border-collapse text-left">
              <thead className="border-b border-outline bg-background">
                <tr>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Reference</th>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Clinic / Facility</th>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Date &amp; Time</th>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Mode</th>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Status</th>
                  <th className="px-5 py-3 text-right font-sans text-label-md text-on-surface-variant">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline">
                {visible.map((appointment) => {
                  const next = nextDoctorStatus(appointment.status);
                  return (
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
                        {appointment.clinic}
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
                        <div className="flex items-center justify-end gap-2">
                          {next ? (
                            <button
                              type="button"
                              onClick={() => setStatusTarget({ appointment, next })}
                              className="whitespace-nowrap rounded-full border border-outline px-4 py-1.5 font-sans text-label-md text-on-surface transition-colors hover:bg-surface-container"
                            >
                              {next.label}
                            </button>
                          ) : null}
                          <Link
                            href={`/dashboard/doctor/appointments/${appointment.id}`}
                            className="whitespace-nowrap rounded-full bg-deep-teal px-4 py-1.5 font-sans text-label-md text-on-primary transition-colors hover:bg-primary"
                          >
                            View Details
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>

          {/* Mobile cards */}
          <div className="flex flex-col gap-3 lg:hidden">
            {visible.map((appointment) => {
              const next = nextDoctorStatus(appointment.status);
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
                      label={getAppointmentStatusLabel(appointment.status)}
                      tone={appointmentTone(appointment.status)}
                    />
                  </div>
                  <span className="font-sans text-body-sm tabular-nums text-on-surface-variant">
                    {formatLocalDate(appointment.localDate, { weekday: true, year: true })} •{" "}
                    {formatSlotTime(appointment.start)} • {appointment.clinic}
                  </span>
                  <span className="font-sans text-body-sm text-on-surface-variant">
                    {appointment.mode === "online" ? "Online" : "In-person"}
                    {appointment.reason ? ` • ${appointment.reason}` : ""}
                  </span>
                  <div className="flex items-center justify-end gap-2 pt-1">
                    {next ? (
                      <button
                        type="button"
                        onClick={() => setStatusTarget({ appointment, next })}
                        className="rounded-full border border-outline px-4 py-1.5 font-sans text-label-md text-on-surface"
                      >
                        {next.label}
                      </button>
                    ) : null}
                    <Link
                      href={`/dashboard/doctor/appointments/${appointment.id}`}
                      className="rounded-full bg-deep-teal px-4 py-1.5 font-sans text-label-md text-on-primary"
                    >
                      Details
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>

          <Pagination page={page} limit={limit} total={total} onPageChange={setPage} />
        </>
      )}

      <ConfirmDialog
        open={Boolean(statusTarget)}
        onOpenChange={(open) => {
          if (!open) setStatusTarget(null);
        }}
        title={statusTarget?.next.label ?? "Update appointment"}
        description={
          statusTarget
            ? `Update ${statusTarget.appointment.bookingReference} to "${getAppointmentStatusLabel(
                statusTarget.next.status,
              )}"? This action follows the backend status transition rules.`
            : ""
        }
        confirmLabel={statusTarget?.next.label ?? "Confirm"}
        isPending={statusMutation.isPending}
        onConfirm={() => {
          if (!statusTarget) return;
          statusMutation.mutate({
            id: statusTarget.appointment.id,
            status: statusTarget.next.status,
          });
        }}
      />
    </div>
  );
}
