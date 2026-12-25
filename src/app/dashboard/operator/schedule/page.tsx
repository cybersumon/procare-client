"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarRange, ChevronLeft, ChevronRight, Info } from "lucide-react";

import { PatientStatusPill, appointmentTone } from "@/components/patient/patient-ui";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { operatorFacilitiesApi } from "@/lib/api/facilities";
import { operatorApi } from "@/lib/api/operator";
import { useAuth } from "@/lib/auth/session";
import { formatLocalDate, formatSlotTime, getAppointmentStatusLabel } from "@/lib/booking";
import { addDays, dhakaToday } from "@/lib/doctor";

export default function OperatorSchedulePage() {
  const { user } = useAuth();
  const today = dhakaToday();
  const [facilityId, setFacilityId] = useState("");
  const [doctorId, setDoctorId] = useState("all");
  const [date, setDate] = useState(today);

  const facilitiesQuery = useQuery({
    queryKey: ["operator-facilities"],
    queryFn: () => operatorFacilitiesApi.list(),
    enabled: user?.role === "operator",
  });

  const facilities = useMemo(() => facilitiesQuery.data?.data ?? [], [facilitiesQuery.data]);
  const activeFacilityId = facilityId || facilities[0]?.id || "";

  const doctorsQuery = useQuery({
    queryKey: ["operator-facility-doctors", activeFacilityId],
    queryFn: () => operatorApi.facilityDoctors(activeFacilityId),
    enabled: Boolean(activeFacilityId),
  });

  const slotsQuery = useQuery({
    queryKey: ["operator-facility-slots", activeFacilityId, date],
    queryFn: () => operatorApi.facilitySlots(activeFacilityId, { localDate: date }),
    enabled: Boolean(activeFacilityId),
  });

  const appointmentsQuery = useQuery({
    queryKey: ["operator-appointments", activeFacilityId, "schedule", date],
    queryFn: () =>
      operatorApi.appointments(activeFacilityId, { localDate: date, limit: 50 }),
    enabled: Boolean(activeFacilityId),
  });

  const doctors = doctorsQuery.data?.data ?? [];
  const slots = useMemo(() => slotsQuery.data?.data ?? [], [slotsQuery.data]);
  const appointments = useMemo(
    () => appointmentsQuery.data?.data ?? [],
    [appointmentsQuery.data],
  );

  const visibleSlots = useMemo(
    () => (doctorId === "all" ? slots : slots.filter((slot) => slot.doctorId === doctorId)),
    [slots, doctorId],
  );

  const visibleAppointments = useMemo(
    () =>
      doctorId === "all"
        ? appointments
        : appointments.filter((appointment) => appointment.doctorId === doctorId),
    [appointments, doctorId],
  );

  const isLoading =
    facilitiesQuery.isLoading || slotsQuery.isLoading || appointmentsQuery.isLoading;

  if (user && user.role !== "operator") {
    return <ErrorState message="This page is available to facility operators only." />;
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
            Schedules &amp; Availability
          </h1>
          <p className="font-sans text-body-md text-on-surface-variant">
            Read-only view of doctor chamber schedules and booked visits.
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1">
            <span className="font-sans text-label-md text-on-surface-variant">Facility</span>
            <select
              value={activeFacilityId}
              onChange={(event) => {
                setFacilityId(event.target.value);
                setDoctorId("all");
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
            <span className="font-sans text-label-md text-on-surface-variant">Doctor</span>
            <select
              value={doctorId}
              onChange={(event) => setDoctorId(event.target.value)}
              className="rounded-full border border-outline bg-surface px-4 py-2 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
            >
              <option value="all">All doctors</option>
              {doctors.map((doctor) => (
                <option key={doctor.id} value={doctor.id}>
                  {doctor.name}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <div className="flex items-start gap-2 rounded-xl border border-mint-accent bg-soft-mint px-4 py-3">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-deep-teal" aria-hidden="true" />
        <span className="font-sans text-body-sm text-deep-teal">
          Doctor chamber schedules are managed by the treating doctor. Operators can review
          availability and booked visits but cannot modify slots.
        </span>
      </div>

      {/* Date navigation */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-outline bg-surface p-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setDate(addDays(date, -1))}
            aria-label="Previous day"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-outline text-on-surface transition-colors hover:bg-surface-container"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <div className="flex flex-col items-center">
            <span className="font-display text-title-md tabular-nums text-on-surface">
              {formatLocalDate(date, { weekday: true, year: true })}
            </span>
            <span className="font-sans text-label-md text-on-surface-variant">
              {date === today ? "Today" : "Selected date"}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setDate(addDays(date, 1))}
            aria-label="Next day"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-outline text-on-surface transition-colors hover:bg-surface-container"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setDate(today)}
            className="rounded-full border border-outline px-4 py-1.5 font-sans text-label-md text-on-surface transition-colors hover:bg-surface-container"
          >
            Today
          </button>
          <label className="flex items-center gap-2">
            <span className="sr-only">Pick a date</span>
            <input
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value || today)}
              className="rounded-full border border-outline bg-background px-3 py-1.5 font-sans text-body-sm tabular-nums text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </label>
        </div>
      </section>

      {isLoading ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-24 w-full rounded-xl" />
        </div>
      ) : facilitiesQuery.isError ? (
        <ErrorState
          message={getApiErrorMessage(facilitiesQuery.error)}
          onRetry={() => void facilitiesQuery.refetch()}
        />
      ) : facilities.length === 0 ? (
        <EmptyState
          title="No assigned facilities"
          description="Schedules appear once you have an active facility assignment."
        />
      ) : slotsQuery.isError || appointmentsQuery.isError ? (
        <ErrorState
          message={getApiErrorMessage(slotsQuery.error ?? appointmentsQuery.error)}
          onRetry={() => {
            void slotsQuery.refetch();
            void appointmentsQuery.refetch();
          }}
        />
      ) : (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <section className="flex min-w-0 flex-col gap-3 lg:col-span-7">
            <div className="flex items-center gap-2">
              <CalendarRange className="h-4 w-4 text-deep-teal" aria-hidden="true" />
              <h2 className="font-display text-title-lg text-on-surface">
                Available Slots ({visibleSlots.length})
              </h2>
            </div>
            {visibleSlots.length === 0 ? (
              <EmptyState
                title="No open slots"
                description="No available slots for this date and doctor selection."
              />
            ) : (
              <div className="flex flex-col gap-2">
                {visibleSlots.map((slot) => (
                  <div
                    key={slot.slotId}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-outline bg-surface px-4 py-3"
                  >
                    <div className="flex flex-col">
                      <span className="font-sans text-label-lg text-on-surface">
                        {slot.doctorName}
                      </span>
                      <span className="font-sans text-body-sm tabular-nums text-on-surface-variant">
                        {formatSlotTime(slot.start)} – {formatSlotTime(slot.end)} •{" "}
                        {slot.mode === "online" ? "Online" : "In-person"}
                      </span>
                    </div>
                    <PatientStatusPill label="Open" tone="success" />
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="flex min-w-0 flex-col gap-3 lg:col-span-5">
            <h2 className="font-display text-title-lg text-on-surface">
              Booked Visits ({visibleAppointments.length})
            </h2>
            {visibleAppointments.length === 0 ? (
              <EmptyState
                title="No booked visits"
                description="No appointments are scheduled for this date and doctor selection."
              />
            ) : (
              <div className="flex flex-col gap-2">
                {visibleAppointments.map((appointment) => (
                  <div
                    key={appointment.id}
                    className="flex flex-col gap-1 rounded-xl border border-outline bg-surface px-4 py-3"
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
                      {formatSlotTime(appointment.start)} – {formatSlotTime(appointment.end)} •{" "}
                      {appointment.mode === "online" ? "Online" : "In-person"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
