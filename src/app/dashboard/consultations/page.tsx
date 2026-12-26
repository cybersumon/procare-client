"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";

import { JoinConsultationButton } from "@/components/patient/join-consultation-button";
import { PatientAvatar, PatientStatusPill, appointmentTone } from "@/components/patient/patient-ui";
import { Pagination } from "@/components/ui/pagination";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { appointmentsApi } from "@/lib/api/appointments";
import { consultationsApi } from "@/lib/api/patient";
import {
  formatDhakaDateTime,
  formatLocalDate,
  formatSlotTime,
  getAppointmentStatusLabel,
} from "@/lib/booking";
import { useNow } from "@/lib/use-now";

type ConsultationFilter = "all" | "upcoming" | "completed" | "cancelled";

const FILTERS: Array<{ key: ConsultationFilter; label: string }> = [
  { key: "all", label: "All" },
  { key: "upcoming", label: "Upcoming" },
  { key: "completed", label: "Completed" },
  { key: "cancelled", label: "Cancelled" },
];

export default function PatientConsultationsPage() {
  const [filter, setFilter] = useState<ConsultationFilter>("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const appointmentsQuery = useQuery({
    queryKey: ["patient-appointments", "consultations"],
    queryFn: () => appointmentsApi.mine({ limit: 50 }),
  });

  const historyQuery = useQuery({
    queryKey: ["patient-consultations", page],
    queryFn: () => consultationsApi.history({ page, limit: 10 }),
  });

  const appointments = appointmentsQuery.data?.data ?? [];
  const history = historyQuery.data?.data ?? [];
  // Render-এ `Date.now()` impure; external store hook থেকে সময় নেওয়া হয়।
  const now = useNow();

  const upcoming = appointments
    .filter(
      (appointment) =>
        ["pending", "confirmed", "in_progress"].includes(appointment.status) &&
        new Date(appointment.startAt).getTime() >= now,
    )
    .sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime());
  const cancelled = appointments.filter((appointment) => appointment.status === "cancelled");

  const completedCount = historyQuery.data?.total ?? 0;

  const visibleUpcoming = upcoming.filter((appointment) => {
    if (filter === "completed" || filter === "cancelled") return false;
    if (!search.trim()) return true;
    const needle = search.trim().toLowerCase();
    return `${appointment.doctorName} ${appointment.clinic} ${appointment.bookingReference}`
      .toLowerCase()
      .includes(needle);
  });

  const visibleHistory = history.filter((item) => {
    if (filter === "upcoming" || filter === "cancelled") return false;
    if (!search.trim()) return true;
    const needle = search.trim().toLowerCase();
    return `${item.doctorName} ${item.clinic} ${item.symptoms.join(" ")}`
      .toLowerCase()
      .includes(needle);
  });

  const visibleCancelled = cancelled.filter((appointment) => {
    if (filter !== "all" && filter !== "cancelled") return false;
    if (!search.trim()) return true;
    const needle = search.trim().toLowerCase();
    return `${appointment.doctorName} ${appointment.clinic} ${appointment.bookingReference}`
      .toLowerCase()
      .includes(needle);
  });

  const isLoading = appointmentsQuery.isLoading || historyQuery.isLoading;
  const isError = appointmentsQuery.isError || historyQuery.isError;
  const error = appointmentsQuery.error ?? historyQuery.error;

  const hasAnyResult =
    visibleUpcoming.length > 0 || visibleHistory.length > 0 || visibleCancelled.length > 0;

  // `upcoming`/`cancelled` array-এর length-ই যথেষ্ট; array নিজে dependency নয়।
  const upcomingCount = upcoming.length;
  const cancelledCount = cancelled.length;
  const counts = useMemo(
    () => ({
      all: upcomingCount + completedCount + cancelledCount,
      upcoming: upcomingCount,
      completed: completedCount,
      cancelled: cancelledCount,
    }),
    [upcomingCount, completedCount, cancelledCount],
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <span className="font-sans text-label-md uppercase tracking-wider text-primary">
            Chamber &amp; Follow-up History
          </span>
          <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
            My Consultations
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 rounded-xl border border-outline bg-surface px-4 py-2">
            <span className="font-sans text-body-sm text-on-surface-variant">Completed Visits</span>
            <span className="font-display text-title-md tabular-nums text-deep-teal">
              {completedCount}
            </span>
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-outline bg-surface px-4 py-2">
            <span className="font-sans text-body-sm text-on-surface-variant">Upcoming</span>
            <span className="font-display text-title-md tabular-nums text-deep-teal">
              {upcoming.length}
            </span>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div
          className="flex w-fit items-center gap-1 overflow-x-auto rounded-full border border-outline bg-surface p-1"
          role="tablist"
          aria-label="Consultation status filter"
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
                    : "text-on-surface-variant hover:text-on-surface"
                }`}
              >
                {item.label} ({counts[item.key]})
              </button>
            );
          })}
        </div>

        <div className="relative w-full lg:w-72">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-on-surface-variant"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search doctor or specialty..."
            aria-label="Search consultations"
            className="w-full rounded-full border border-outline bg-surface py-2 pl-10 pr-4 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>
      </div>

      {isLoading ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-28 w-full rounded-xl" />
          <Skeleton className="h-28 w-full rounded-xl" />
        </div>
      ) : isError ? (
        <ErrorState
          message={getApiErrorMessage(error)}
          onRetry={() => {
            void appointmentsQuery.refetch();
            void historyQuery.refetch();
          }}
        />
      ) : !hasAnyResult ? (
        <EmptyState
          title="No consultations found"
          description="Your upcoming visits and completed consultation records will appear here."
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
        <div className="flex flex-col gap-4">
          {/* Upcoming visits */}
          {visibleUpcoming.map((appointment) => (
            <article
              key={appointment.id}
              className="flex flex-col gap-4 rounded-xl border border-outline bg-surface p-4 lg:flex-row lg:items-center lg:justify-between lg:p-6"
            >
              <div className="flex min-w-0 items-start gap-4">
                <PatientAvatar name={appointment.doctorName} size="md" />
                <div className="flex min-w-0 flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <PatientStatusPill
                      label={getAppointmentStatusLabel(appointment.status)}
                      tone={appointmentTone(appointment.status)}
                    />
                    <span className="font-sans text-label-md tabular-nums text-on-surface-variant">
                      {formatLocalDate(appointment.localDate, { year: true })} •{" "}
                      {formatSlotTime(appointment.start)}
                    </span>
                    <span className="font-sans text-body-sm tabular-nums text-on-surface-variant">
                      Ref: {appointment.bookingReference}
                    </span>
                  </div>
                  <h2 className="font-display text-title-lg text-on-surface">
                    {appointment.doctorName}
                  </h2>
                  <p className="font-sans text-body-sm text-on-surface-variant">
                    {appointment.clinic} •{" "}
                    {appointment.mode === "online" ? "Online consultation" : "In-person visit"}
                  </p>
                  {appointment.reason ? (
                    <p className="font-sans text-body-sm text-on-surface">
                      Visit Reason: {appointment.reason}
                    </p>
                  ) : null}
                </div>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                {appointment.mode === "online" &&
                ["confirmed", "in_progress"].includes(appointment.status) ? (
                  <JoinConsultationButton appointmentId={appointment.id} />
                ) : null}
                <Link
                  href={`/dashboard/appointments/${appointment.id}`}
                  className="rounded-full bg-deep-teal px-5 py-2 font-sans text-label-lg text-on-primary transition-colors hover:bg-primary"
                >
                  View Details
                </Link>
              </div>
            </article>
          ))}

          {/* Completed consultations (clinical history) */}
          {visibleHistory.map((item) => (
            <article
              key={item.consultationId}
              className="flex flex-col gap-4 rounded-xl border border-outline bg-surface p-4 lg:flex-row lg:items-center lg:justify-between lg:p-6"
            >
              <div className="flex min-w-0 items-start gap-4">
                <PatientAvatar name={item.doctorName} size="md" />
                <div className="flex min-w-0 flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <PatientStatusPill label="Completed" tone="neutral" />
                    <span className="font-sans text-label-md tabular-nums text-on-surface-variant">
                      {formatDhakaDateTime(item.date)}
                    </span>
                  </div>
                  <h2 className="font-display text-title-lg text-on-surface">{item.doctorName}</h2>
                  <p className="font-sans text-body-sm text-on-surface-variant">
                    {item.clinic} •{" "}
                    {item.mode === "online" ? "Online consultation" : "In-person visit"}
                  </p>
                  {item.symptoms.length > 0 ? (
                    <p className="font-sans text-body-sm text-on-surface">
                      Symptoms: {item.symptoms.join(", ")}
                    </p>
                  ) : null}
                  {item.prescriptions.length > 0 ? (
                    <p className="font-sans text-body-sm text-on-surface-variant">
                      Prescriptions: {item.prescriptions.length} recorded
                    </p>
                  ) : null}
                </div>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <Link
                  href={`/dashboard/appointments/${item.appointmentId}`}
                  className="rounded-full bg-soft-mint px-5 py-2 font-sans text-label-lg text-deep-teal transition-colors hover:bg-mint-accent/40"
                >
                  View Details
                </Link>
              </div>
            </article>
          ))}

          {/* Cancelled appointments */}
          {visibleCancelled.map((appointment) => (
            <article
              key={appointment.id}
              className="flex flex-col gap-4 rounded-xl border border-outline bg-surface p-4 lg:flex-row lg:items-center lg:justify-between lg:p-6"
            >
              <div className="flex min-w-0 items-start gap-4">
                <PatientAvatar name={appointment.doctorName} size="md" />
                <div className="flex min-w-0 flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <PatientStatusPill label="Cancelled" tone="danger" />
                    <span className="font-sans text-label-md tabular-nums text-on-surface-variant">
                      {formatLocalDate(appointment.localDate, { year: true })} •{" "}
                      {formatSlotTime(appointment.start)}
                    </span>
                    <span className="font-sans text-body-sm tabular-nums text-on-surface-variant">
                      Ref: {appointment.bookingReference}
                    </span>
                  </div>
                  <h2 className="font-display text-title-lg text-on-surface">
                    {appointment.doctorName}
                  </h2>
                  <p className="font-sans text-body-sm text-on-surface-variant">
                    {appointment.clinic}
                  </p>
                  {appointment.cancellationReason ? (
                    <p className="font-sans text-body-sm text-on-surface-variant">
                      Reason: {appointment.cancellationReason}
                    </p>
                  ) : null}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Link
                  href={`/dashboard/appointments/${appointment.id}`}
                  className="rounded-full border border-outline px-5 py-2 font-sans text-label-lg text-on-surface transition-colors hover:bg-surface-container"
                >
                  View Details
                </Link>
              </div>
            </article>
          ))}

          <Pagination
            page={page}
            limit={historyQuery.data?.limit ?? 10}
            total={historyQuery.data?.total ?? 0}
            onPageChange={setPage}
          />
        </div>
      )}
    </div>
  );
}
