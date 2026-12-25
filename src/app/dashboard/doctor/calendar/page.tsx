"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { PatientStatusPill, appointmentTone } from "@/components/patient/patient-ui";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { doctorApi, type ScheduleException } from "@/lib/api/doctor";
import type { Appointment } from "@/lib/api/types";
import { formatSlotTime, getAppointmentStatusLabel } from "@/lib/booking";
import {
  addDays,
  addMonths,
  buildMonthGrid,
  dayOfMonth,
  dhakaToday,
  formatDoctorDate,
  formatDoctorWeekday,
  formatMonthLabel,
  startOfWeek,
} from "@/lib/doctor";

type ViewMode = "month" | "week" | "day";

export default function DoctorCalendarPage() {
  const today = dhakaToday();
  const [view, setView] = useState<ViewMode>("week");
  const [anchor, setAnchor] = useState(today);
  const [selectedDate, setSelectedDate] = useState(today);

  // দৃশ্যমান range হিসাব — month/week/day অনুযায়ী।
  const range = useMemo(() => {
    if (view === "month") {
      const grid = buildMonthGrid(anchor);
      return { from: grid[0], to: grid[grid.length - 1], days: grid };
    }
    if (view === "week") {
      const start = startOfWeek(anchor);
      const days = Array.from({ length: 7 }, (_, index) => addDays(start, index));
      return { from: days[0], to: days[6], days };
    }
    return { from: anchor, to: anchor, days: [anchor] };
  }, [view, anchor]);

  const queueQuery = useQuery({
    queryKey: ["doctor-queue", "calendar"],
    queryFn: () => doctorApi.queue({ limit: 50 }),
  });

  const slotsQuery = useQuery({
    queryKey: ["doctor-slots", "calendar", range.from, range.to],
    queryFn: () => doctorApi.slots({ from: range.from, to: range.to }),
    retry: false,
  });

  // Leave ও custom-hour exception — calendar-এ চিহ্নিত করার জন্য।
  const exceptionsQuery = useQuery({
    queryKey: ["doctor-schedule-exceptions", "calendar", range.from, range.to],
    queryFn: () => doctorApi.scheduleExceptions({ from: range.from, to: range.to }),
    retry: false,
  });

  const appointments = useMemo(() => queueQuery.data?.data ?? [], [queueQuery.data]);
  const schedules = useMemo(() => slotsQuery.data?.data ?? [], [slotsQuery.data]);
  const exceptions = useMemo(() => exceptionsQuery.data?.data ?? [], [exceptionsQuery.data]);

  const exceptionsByDate = useMemo(() => {
    const map = new Map<string, ScheduleException[]>();
    for (const exception of exceptions) {
      const list = map.get(exception.localDate) ?? [];
      list.push(exception);
      map.set(exception.localDate, list);
    }
    return map;
  }, [exceptions]);

  const appointmentsByDate = useMemo(() => {
    const map = new Map<string, Appointment[]>();
    for (const appointment of appointments) {
      const list = map.get(appointment.localDate) ?? [];
      list.push(appointment);
      map.set(appointment.localDate, list);
    }
    return map;
  }, [appointments]);

  const slotsByDate = useMemo(() => {
    const map = new Map<string, typeof schedules>();
    for (const schedule of schedules) {
      const list = map.get(schedule.localDate) ?? [];
      list.push(schedule);
      map.set(schedule.localDate, list);
    }
    return map;
  }, [schedules]);

  const selectedAppointments = appointmentsByDate.get(selectedDate) ?? [];
  const selectedSlots = (slotsByDate.get(selectedDate) ?? []).flatMap((schedule) => schedule.slots);
  const selectedExceptions = exceptionsByDate.get(selectedDate) ?? [];

  const navigate = (direction: -1 | 1) => {
    if (view === "month") setAnchor(addMonths(anchor, direction));
    else if (view === "week") setAnchor(addDays(anchor, direction * 7));
    else setAnchor(addDays(anchor, direction));
  };

  const goToday = () => {
    setAnchor(today);
    setSelectedDate(today);
  };

  const rangeLabel =
    view === "month"
      ? formatMonthLabel(anchor)
      : view === "week"
        ? `${formatDoctorDate(range.from)} – ${formatDoctorDate(range.to, { year: true })}`
        : formatDoctorDate(anchor, { weekday: true, year: true });

  const isLoading = queueQuery.isLoading || slotsQuery.isLoading;
  const isError = queueQuery.isError;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
            Schedule Calendar
          </h1>
          <p className="font-sans text-body-md text-on-surface-variant">
            Actual appointments and published availability slots in Asia/Dhaka time.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 rounded-full border border-outline bg-surface p-1">
            {(["month", "week", "day"] as ViewMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setView(mode)}
                aria-pressed={view === mode}
                className={`rounded-full px-3 py-1.5 font-sans text-label-md capitalize transition-colors ${
                  view === mode
                    ? "bg-deep-teal text-on-primary"
                    : "text-on-surface-variant hover:bg-surface-container"
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Calendar */}
        <section className="flex min-w-0 flex-col gap-4 rounded-xl border border-outline bg-surface p-4 lg:col-span-8 lg:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => navigate(-1)}
                aria-label="Previous period"
                className="rounded-full border border-outline p-1.5 text-on-surface hover:bg-surface-container"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => navigate(1)}
                aria-label="Next period"
                className="rounded-full border border-outline p-1.5 text-on-surface hover:bg-surface-container"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <h2 className="font-display text-title-lg tabular-nums text-on-surface">{rangeLabel}</h2>
              <button
                type="button"
                onClick={goToday}
                className="rounded-full border border-outline px-3 py-1 font-sans text-label-md text-on-surface hover:bg-surface-container"
              >
                Today
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-3 font-sans text-body-sm text-on-surface-variant">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-deep-teal" />
                Booked
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-mint-accent" />
                Available
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-outline" />
                Unavailable
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-error" />
                Leave
              </span>
            </div>
          </div>

          {isLoading ? (
            <Skeleton className="h-64 w-full rounded-xl" />
          ) : isError ? (
            <ErrorState
              message={getApiErrorMessage(queueQuery.error)}
              onRetry={() => void queueQuery.refetch()}
            />
          ) : view === "month" ? (
            <div className="grid grid-cols-7 gap-1.5">
              {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((label) => (
                <span
                  key={label}
                  className="px-1 py-1 text-center font-sans text-label-md text-on-surface-variant"
                >
                  {label}
                </span>
              ))}
              {range.days.map((day) => {
                const dayAppointments = appointmentsByDate.get(day) ?? [];
                const daySlots = (slotsByDate.get(day) ?? []).flatMap((schedule) => schedule.slots);
                const inMonth = day.slice(0, 7) === anchor.slice(0, 7);
                const isToday = day === today;
                const isSelected = day === selectedDate;
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => setSelectedDate(day)}
                    className={`flex min-h-20 flex-col gap-1 rounded-lg border p-1.5 text-left transition-colors ${
                      isSelected
                        ? "border-2 border-deep-teal bg-soft-mint"
                        : isToday
                          ? "border-mint-accent bg-soft-mint"
                          : "border-outline bg-background hover:bg-surface-container"
                    } ${inMonth ? "" : "opacity-50"}`}
                  >
                    <span
                      className={`font-sans text-label-md tabular-nums ${
                        isToday ? "text-deep-teal" : "text-on-surface"
                      }`}
                    >
                      {dayOfMonth(day)}
                    </span>
                    {dayAppointments.length > 0 ? (
                      <span className="rounded bg-deep-teal px-1 py-0.5 font-sans text-[10px] text-on-primary">
                        {dayAppointments.length} booked
                      </span>
                    ) : null}
                    {daySlots.some((slot) => slot.state === "available") ? (
                      <span className="rounded border border-mint-accent bg-surface px-1 py-0.5 font-sans text-[10px] text-deep-teal">
                        {daySlots.filter((slot) => slot.state === "available").length} open
                      </span>
                    ) : null}
                    {(exceptionsByDate.get(day) ?? []).length > 0 ? (
                      <span className="rounded border border-error/40 bg-surface px-1 py-0.5 font-sans text-[10px] text-error">
                        Leave
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          ) : (
            <div
              className={`grid gap-2 ${
                view === "week" ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4" : "grid-cols-1"
              }`}
            >
              {range.days.map((day) => {
                const dayAppointments = appointmentsByDate.get(day) ?? [];
                const daySlots = (slotsByDate.get(day) ?? []).flatMap((schedule) => schedule.slots);
                const isToday = day === today;
                const isSelected = day === selectedDate;
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => setSelectedDate(day)}
                    className={`flex flex-col gap-1.5 rounded-xl border p-3 text-left transition-colors ${
                      isSelected
                        ? "border-2 border-deep-teal bg-soft-mint"
                        : isToday
                          ? "border-mint-accent bg-soft-mint"
                          : "border-outline bg-background hover:bg-surface-container"
                    }`}
                  >
                    <span
                      className={`font-sans text-label-md tabular-nums ${
                        isToday ? "text-deep-teal" : "text-on-surface-variant"
                      }`}
                    >
                      {formatDoctorWeekday(day)} {dayOfMonth(day)}
                      {isToday ? " (Today)" : ""}
                    </span>
                    {dayAppointments.length === 0 && daySlots.length === 0 ? (
                      <span className="rounded-lg border border-outline bg-surface px-2 py-1.5 font-sans text-label-md text-on-surface-variant">
                        No schedule
                      </span>
                    ) : null}
                    {(exceptionsByDate.get(day) ?? []).length > 0 ? (
                      <span className="rounded-lg border border-error/40 bg-surface px-2 py-1.5 font-sans text-label-md text-error">
                        Leave / exception
                      </span>
                    ) : null}
                    {dayAppointments.slice(0, 3).map((appointment) => (
                      <span
                        key={appointment.id}
                        className="rounded-lg bg-deep-teal px-2 py-1.5 font-sans text-label-md tabular-nums text-on-primary"
                      >
                        {formatSlotTime(appointment.start)} • {appointment.bookingReference}
                      </span>
                    ))}
                    {daySlots
                      .filter((slot) => slot.state === "available")
                      .slice(0, 2)
                      .map((slot) => (
                        <span
                          key={slot.slotId}
                          className="rounded-lg border border-mint-accent bg-surface px-2 py-1.5 font-sans text-label-md tabular-nums text-deep-teal"
                        >
                          {formatSlotTime(slot.start)} • Open
                        </span>
                      ))}
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Selected day preview */}
        <aside className="flex min-w-0 flex-col gap-4 rounded-xl border border-outline bg-surface p-5 lg:col-span-4">
          <h2 className="font-display text-title-lg text-on-surface">
            {formatDoctorDate(selectedDate, { weekday: true, year: true })}
          </h2>

          {selectedExceptions.length > 0 ? (
            <div className="flex flex-col gap-1.5 rounded-xl border border-error/40 bg-surface p-3">
              <span className="font-sans text-label-md text-error">Leave / exception</span>
              {selectedExceptions.map((exception) => (
                <span key={exception.id} className="font-sans text-body-sm text-on-surface">
                  {exception.type === "full_day"
                    ? "Full-day leave"
                    : exception.type === "partial_day"
                      ? `Unavailable ${exception.start}–${exception.end}`
                      : `Custom hours ${exception.start}–${exception.end}`}
                  {" • "}
                  {exception.reason}
                </span>
              ))}
            </div>
          ) : null}

          {selectedAppointments.length === 0 && selectedSlots.length === 0 ? (
            <EmptyState
              title="Nothing scheduled"
              description="No appointments or slots on this date."
            />
          ) : (
            <div className="flex flex-col gap-3">
              {selectedAppointments.map((appointment) => (
                <div
                  key={appointment.id}
                  className="flex flex-col gap-1.5 rounded-xl border border-mint-accent bg-soft-mint p-3"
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
                  <span className="font-sans text-body-sm tabular-nums text-on-surface">
                    {formatSlotTime(appointment.start)} – {formatSlotTime(appointment.end)}
                  </span>
                  <span className="font-sans text-body-sm text-on-surface-variant">
                    {appointment.clinic} • {appointment.mode === "online" ? "Online" : "In-person"}
                  </span>
                  <Link
                    href={`/dashboard/doctor/appointments/${appointment.id}`}
                    className="mt-1 rounded-full bg-deep-teal py-2 text-center font-sans text-label-md text-on-primary transition-colors hover:bg-primary"
                  >
                    Open Appointment Details
                  </Link>
                </div>
              ))}

              {selectedSlots
                .slice()
                .sort((a, b) => a.start.localeCompare(b.start))
                .map((slot) => (
                  <div
                    key={slot.slotId}
                    className={`flex items-center justify-between gap-2 rounded-xl border p-3 ${
                      slot.state === "available"
                        ? "border-mint-accent bg-soft-mint"
                        : "border-outline bg-background"
                    }`}
                  >
                    <div className="flex flex-col">
                      <span className="font-sans text-label-md tabular-nums text-on-surface">
                        {formatSlotTime(slot.start)} – {formatSlotTime(slot.end)}
                      </span>
                      <span className="font-sans text-body-sm text-on-surface-variant">
                        {slot.state === "available"
                          ? "Open slot"
                          : slot.state === "booked"
                            ? "Booked (locked)"
                            : "Held"} • {slot.mode === "online" ? "Online" : "In-person"}
                      </span>
                    </div>
                    {slot.state === "available" ? (
                      <Link
                        href="/dashboard/doctor/availability"
                        className="rounded-full border border-deep-teal px-3 py-1.5 font-sans text-label-md text-deep-teal"
                      >
                        Edit
                      </Link>
                    ) : null}
                  </div>
                ))}
            </div>
          )}

          <Link
            href="/dashboard/doctor/availability"
            className="rounded-full border border-outline py-2.5 text-center font-sans text-label-lg text-on-surface transition-colors hover:bg-surface-container"
          >
            Edit Time Slots
          </Link>
        </aside>
      </div>
    </div>
  );
}
