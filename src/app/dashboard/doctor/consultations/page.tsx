"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { CheckCircle2, Search, Stethoscope, Video } from "lucide-react";

import { PatientStatusPill, appointmentTone } from "@/components/patient/patient-ui";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { doctorApi } from "@/lib/api/doctor";
import type { Appointment } from "@/lib/api/types";
import {
  formatLocalDate,
  formatSlotTime,
  getAppointmentStatusLabel,
} from "@/lib/booking";
import { dhakaToday } from "@/lib/doctor";

type ConsultFilter = "all" | "upcoming" | "in_progress" | "completed" | "cancelled";

const FILTERS: Array<{ key: ConsultFilter; label: string }> = [
  { key: "all", label: "All" },
  { key: "upcoming", label: "Upcoming" },
  { key: "in_progress", label: "In Progress" },
  { key: "completed", label: "Completed" },
  { key: "cancelled", label: "Cancelled" },
];

function matchesFilter(appointment: Appointment, filter: ConsultFilter, today: string): boolean {
  if (filter === "all") return true;
  if (filter === "upcoming") {
    return (
      ["pending", "confirmed"].includes(appointment.status) && appointment.localDate >= today
    );
  }
  return appointment.status === filter;
}

export default function DoctorConsultationsPage() {
  const today = dhakaToday();
  const [filter, setFilter] = useState<ConsultFilter>("all");
  const [search, setSearch] = useState("");
  const [meetingTarget, setMeetingTarget] = useState<Appointment | null>(null);

  const queueQuery = useQuery({
    queryKey: ["doctor-queue", "consultations"],
    queryFn: () => doctorApi.queue({ limit: 50 }),
  });

  const meetingMutation = useMutation({
    mutationFn: (appointmentId: string) => doctorApi.startMeeting(appointmentId),
    onSuccess: (response) => {
      const access = response.data;
      setMeetingTarget(null);
      // Server-issued room URL ও token — নতুন tab-এ খুলি।
      const url = `${access.roomUrl}${access.roomUrl.includes("?") ? "&" : "?"}t=${encodeURIComponent(access.token)}`;
      window.open(url, "_blank", "noopener,noreferrer");
      toast.success("Meeting access issued. Opening secure room.");
    },
    onError: (error) => {
      setMeetingTarget(null);
      toast.error(getApiErrorMessage(error));
    },
  });

  const appointments = useMemo(() => queueQuery.data?.data ?? [], [queueQuery.data]);

  const visible = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return appointments
      .filter((appointment) => matchesFilter(appointment, filter, today))
      .filter((appointment) => {
        if (!needle) return true;
        const haystack = `${appointment.bookingReference} ${appointment.clinic} ${appointment.reason ?? ""}`.toLowerCase();
        return haystack.includes(needle);
      })
      .sort((a, b) => new Date(b.startAt).getTime() - new Date(a.startAt).getTime());
  }, [appointments, filter, search, today]);

  const completedCount = appointments.filter((item) => item.status === "completed").length;
  const inProgressCount = appointments.filter((item) => item.status === "in_progress").length;
  const upcomingCount = appointments.filter(
    (item) => ["pending", "confirmed"].includes(item.status) && item.localDate >= today,
  ).length;

  const canStartMeeting = (appointment: Appointment) =>
    appointment.mode === "online" && ["confirmed", "in_progress"].includes(appointment.status);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
          Consultations
        </h1>
        <p className="font-sans text-body-md text-on-surface-variant">
          Review assigned consultations, open clinical notes, and start authorized online meetings.
        </p>
      </div>

      {/* KPI strip */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="flex items-center justify-between rounded-xl border border-outline bg-surface p-4">
          <div>
            <span className="font-sans text-body-sm text-on-surface-variant">Completed</span>
            <p className="font-display text-headline-md tabular-nums text-on-surface">{completedCount}</p>
          </div>
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-soft-mint text-deep-teal">
            <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
          </span>
        </div>
        <div className="flex items-center justify-between rounded-xl border border-outline bg-surface p-4">
          <div>
            <span className="font-sans text-body-sm text-on-surface-variant">In Progress</span>
            <p className="font-display text-headline-md tabular-nums text-on-surface">{inProgressCount}</p>
          </div>
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-soft-mint text-deep-teal">
            <Stethoscope className="h-5 w-5" aria-hidden="true" />
          </span>
        </div>
        <div className="flex items-center justify-between rounded-xl border border-outline bg-surface p-4">
          <div>
            <span className="font-sans text-body-sm text-on-surface-variant">Upcoming</span>
            <p className="font-display text-headline-md tabular-nums text-on-surface">{upcomingCount}</p>
          </div>
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-soft-mint text-deep-teal">
            <Video className="h-5 w-5" aria-hidden="true" />
          </span>
        </div>
      </section>

      {/* Filters */}
      <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-4 lg:flex-row lg:items-center lg:justify-between">
        <div
          className="flex items-center gap-1 overflow-x-auto"
          role="tablist"
          aria-label="Filter consultations"
        >
          {FILTERS.map((item) => {
            const active = filter === item.key;
            return (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(item.key)}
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
          <span className="sr-only">Search consultations</span>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-on-surface-variant"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search reference or clinic..."
            className="w-full rounded-full border border-outline bg-background py-1.5 pl-9 pr-4 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </label>
      </section>

      {queueQuery.isLoading ? (
        <div className="flex flex-col gap-3">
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
          title="No consultations found"
          description="Consultations assigned to you will appear here."
        />
      ) : (
        <>
          {/* Desktop table */}
          <section className="hidden overflow-hidden rounded-xl border border-outline bg-surface lg:block">
            <table className="w-full border-collapse text-left">
              <thead className="border-b border-outline bg-background">
                <tr>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Reference</th>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Clinic</th>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Date &amp; Time</th>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Mode</th>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Status</th>
                  <th className="px-5 py-3 text-right font-sans text-label-md text-on-surface-variant">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline">
                {visible.map((appointment) => (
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
                        {canStartMeeting(appointment) ? (
                          <button
                            type="button"
                            onClick={() => setMeetingTarget(appointment)}
                            className="whitespace-nowrap rounded-full border border-outline px-4 py-1.5 font-sans text-label-md text-on-surface transition-colors hover:bg-surface-container"
                          >
                            Start Meeting
                          </button>
                        ) : null}
                        <Link
                          href={`/dashboard/doctor/consultations/${appointment.id}`}
                          className="whitespace-nowrap rounded-full bg-deep-teal px-4 py-1.5 font-sans text-label-md text-on-primary transition-colors hover:bg-primary"
                        >
                          View Consultation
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
            {visible.map((appointment) => (
              <article
                key={appointment.id}
                className="flex flex-col gap-2 rounded-xl border border-outline bg-surface p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-sans text-label-md tabular-nums text-deep-teal">
                    {appointment.bookingReference}
                  </span>
                  <PatientStatusPill
                    label={getAppointmentStatusLabel(appointment.status)}
                    tone={appointmentTone(appointment.status)}
                  />
                </div>
                <span className="font-sans text-body-sm tabular-nums text-on-surface-variant">
                  {appointment.clinic} • {formatLocalDate(appointment.localDate, { weekday: true })} •{" "}
                  {formatSlotTime(appointment.start)}
                </span>
                <span className="font-sans text-body-sm text-on-surface-variant">
                  {appointment.mode === "online" ? "Online" : "In-person"}
                </span>
                <div className="flex items-center justify-end gap-2 pt-1">
                  {canStartMeeting(appointment) ? (
                    <button
                      type="button"
                      onClick={() => setMeetingTarget(appointment)}
                      className="rounded-full border border-outline px-4 py-1.5 font-sans text-label-md text-on-surface"
                    >
                      Start Meeting
                    </button>
                  ) : null}
                  <Link
                    href={`/dashboard/doctor/consultations/${appointment.id}`}
                    className="rounded-full bg-deep-teal px-4 py-1.5 font-sans text-label-md text-on-primary"
                  >
                    View Consultation
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </>
      )}

      {/* Meeting confirmation */}
      {meetingTarget ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-midnight-navy/50 p-4 backdrop-blur-sm">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Start online consultation meeting"
            className="flex w-full max-w-md flex-col gap-4 rounded-2xl border border-outline bg-surface p-5"
          >
            <h2 className="font-display text-title-lg text-on-surface">Start Online Meeting</h2>
            <p className="font-sans text-body-md text-on-surface-variant">
              Start the secure Daily video room for {meetingTarget.bookingReference}? The server
              issues a private room URL and meeting token. If Daily is not configured, an
              unavailable message will be shown.
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setMeetingTarget(null)}
                disabled={meetingMutation.isPending}
                className="rounded-full border border-outline px-4 py-2 font-sans text-label-md text-on-surface disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => meetingMutation.mutate(meetingTarget.id)}
                disabled={meetingMutation.isPending}
                className="rounded-full bg-deep-teal px-4 py-2 font-sans text-label-md text-on-primary disabled:opacity-60"
              >
                {meetingMutation.isPending ? "Starting…" : "Start Meeting"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
