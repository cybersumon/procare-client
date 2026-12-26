"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Info,
  Loader2,
  Lock,
  XCircle,
} from "lucide-react";

import { PatientAvatar } from "@/components/patient/patient-ui";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { ApiError, getApiErrorMessage } from "@/lib/api/client";
import { appointmentsApi } from "@/lib/api/appointments";
import { doctorsApi } from "@/lib/api/doctors";
import {
  formatLocalDate,
  formatLocalWeekday,
  formatSlotTime,
} from "@/lib/booking";
import { formatCurrency } from "@/lib/utils";
import { useNow } from "@/lib/use-now";

export default function PatientReschedulePage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const appointmentId = params.id;

  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null);
  const [conflictMessage, setConflictMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const appointmentQuery = useQuery({
    queryKey: ["patient-appointment", appointmentId],
    queryFn: () => appointmentsApi.get(appointmentId),
    enabled: Boolean(appointmentId),
  });

  const appointment = appointmentQuery.data?.data;

  const slotsQuery = useQuery({
    queryKey: ["doctor-slots", appointment?.doctorId],
    queryFn: () => doctorsApi.slots(appointment!.doctorId),
    enabled: Boolean(appointment?.doctorId),
  });

  // Render-এ `Date.now()` impure; external store hook থেকে সময় নেওয়া হয়।
  const now = useNow();

  // Backend reschedule নিয়ম: একই doctor, একই mode ও একই fee-র available slot দরকার।
  const eligibleSlots = useMemo(() => {
    if (!appointment) return [];
    return (slotsQuery.data?.data ?? []).filter(
      (slot) =>
        slot.slotId !== appointment.slotId &&
        slot.mode === appointment.mode &&
        slot.fee === appointment.fee &&
        new Date(slot.startAt).getTime() > now,
    );
  }, [slotsQuery.data, appointment, now]);

  const dates = useMemo(
    () => Array.from(new Set(eligibleSlots.map((slot) => slot.localDate))).sort(),
    [eligibleSlots],
  );

  const effectiveDate = useMemo(() => {
    if (selectedDate && dates.includes(selectedDate)) return selectedDate;
    return dates[0] ?? null;
  }, [selectedDate, dates]);

  const dateSlots = useMemo(
    () => eligibleSlots.filter((slot) => slot.localDate === effectiveDate),
    [eligibleSlots, effectiveDate],
  );

  const selectedSlot = useMemo(
    () => eligibleSlots.find((slot) => slot.slotId === selectedSlotId) ?? null,
    [eligibleSlots, selectedSlotId],
  );

  const rescheduleMutation = useMutation({
    mutationFn: () => {
      if (!selectedSlot) throw new Error("Select a new slot first.");
      return appointmentsApi.reschedule(appointmentId, selectedSlot.slotId);
    },
    onSuccess: () => {
      toast.success("Appointment rescheduled successfully.");
      void queryClient.invalidateQueries({ queryKey: ["patient-appointment", appointmentId] });
      void queryClient.invalidateQueries({ queryKey: ["patient-appointments"] });
      router.push(`/dashboard/appointments/${appointmentId}`);
    },
    onError: (error) => {
      if (error instanceof ApiError && error.status === 409) {
        setConflictMessage(
          error.message ||
            "Selected slot is no longer available. Available slots have been refreshed.",
        );
        setSelectedSlotId(null);
        void slotsQuery.refetch();
        return;
      }
      setErrorMessage(getApiErrorMessage(error));
    },
  });

  if (appointmentQuery.isLoading) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-32 w-full rounded-xl" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  if (appointmentQuery.isError || !appointment) {
    return (
      <ErrorState
        message={getApiErrorMessage(appointmentQuery.error)}
        onRetry={() => void appointmentQuery.refetch()}
      />
    );
  }

  const canReschedule = ["pending", "confirmed"].includes(appointment.status);

  if (!canReschedule) {
    return (
      <EmptyState
        title="This appointment cannot be rescheduled"
        description="Only pending or confirmed appointments are eligible for rescheduling."
        action={
          <Link
            href={`/dashboard/appointments/${appointmentId}`}
            className="mt-2 rounded-full bg-deep-teal px-5 py-2.5 font-sans text-label-lg text-on-primary"
          >
            Back to Appointment Details
          </Link>
        }
      />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <Link
          href={`/dashboard/appointments/${appointmentId}`}
          className="inline-flex items-center gap-1.5 font-sans text-label-md text-deep-teal hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Appointment Details
        </Link>
        <span className="font-sans text-label-md uppercase tracking-wider tabular-nums text-primary">
          Reschedule Booking • {appointment.bookingReference}
        </span>
        <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
          Choose a New Date &amp; Time
        </h1>
      </div>

      {conflictMessage ? (
        <div
          role="alert"
          className="flex flex-col items-start justify-between gap-3 rounded-xl border border-error/40 bg-surface p-4 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-error/10 text-error">
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="flex flex-col gap-0.5">
              <span className="font-display text-title-md text-error">
                Selected Time Slot Just Filled
              </span>
              <span className="font-sans text-body-md text-on-surface-variant">
                {conflictMessage}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setConflictMessage(null);
              void slotsQuery.refetch();
            }}
            className="shrink-0 rounded-full border border-outline bg-surface px-4 py-2 font-sans text-label-lg text-on-surface hover:bg-surface-container"
          >
            Refresh Slots
          </button>
        </div>
      ) : null}

      {errorMessage ? (
        <div
          role="alert"
          className="flex flex-col items-start justify-between gap-3 rounded-xl border border-error/40 bg-surface p-4 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-error/10 text-error">
              <XCircle className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="flex flex-col gap-0.5">
              <span className="font-display text-title-md text-error">
                Unable to Complete Reschedule
              </span>
              <span className="font-sans text-body-md text-on-surface-variant">{errorMessage}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="shrink-0 rounded-full bg-deep-teal px-4 py-2 font-sans text-label-lg text-on-primary"
          >
            Try Again
          </button>
        </div>
      ) : null}

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-8">
          {/* Locked doctor & facility */}
          <section className="flex flex-col gap-4 rounded-xl border border-outline bg-surface p-5 lg:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-4">
                <PatientAvatar name={appointment.doctorName} size="md" />
                <div className="flex flex-col gap-0.5">
                  <span className="font-sans text-label-md text-primary">
                    {appointment.clinic}
                  </span>
                  <h2 className="font-display text-title-lg text-on-surface">
                    {appointment.doctorName}
                  </h2>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-outline bg-background px-4 py-1.5 font-sans text-label-md text-on-surface-variant">
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                Doctor &amp; Facility Locked
              </span>
            </div>

            <div className="flex items-start gap-2 rounded-lg bg-background px-4 py-3">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <span className="font-sans text-body-sm text-on-surface-variant">
                Rescheduling keeps your verified payment and chamber assignment. To switch doctors
                or hospitals, cancel and create a new booking.
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-outline pt-4">
              <span className="font-sans text-body-sm text-on-surface-variant">Current slot</span>
              <span className="font-sans text-label-lg tabular-nums text-on-surface line-through">
                {formatLocalDate(appointment.localDate, { weekday: true, year: true })} •{" "}
                {formatSlotTime(appointment.start)}
              </span>
            </div>
          </section>

          {/* Date & slot picker */}
          <section className="flex flex-col gap-5 rounded-xl border border-outline bg-surface p-5 lg:p-6">
            <div className="flex flex-col gap-0.5">
              <h2 className="font-display text-title-lg text-on-surface">1. Select New Date</h2>
              <p className="font-sans text-body-sm text-on-surface-variant">
                Showing available chamber days for {appointment.doctorName} at {appointment.clinic}
              </p>
            </div>

            {slotsQuery.isLoading ? (
              <Skeleton className="h-32 w-full" />
            ) : slotsQuery.isError ? (
              <ErrorState
                message={getApiErrorMessage(slotsQuery.error)}
                onRetry={() => void slotsQuery.refetch()}
              />
            ) : dates.length === 0 ? (
              <EmptyState
                title="No alternative slots available"
                description="There are no other available slots matching this appointment's mode and fee."
              />
            ) : (
              <>
                <div className="flex gap-2 overflow-x-auto pb-1 sm:grid sm:grid-cols-5 sm:overflow-visible">
                  {dates.map((date) => {
                    const active = date === effectiveDate;
                    const count = eligibleSlots.filter((slot) => slot.localDate === date).length;
                    return (
                      <button
                        key={date}
                        type="button"
                        onClick={() => {
                          setSelectedDate(date);
                          if (selectedSlot && selectedSlot.localDate !== date) {
                            setSelectedSlotId(null);
                          }
                        }}
                        aria-pressed={active}
                        className={`flex min-w-[92px] shrink-0 flex-col items-center gap-1 rounded-xl border p-3 transition-colors ${
                          active
                            ? "border-2 border-deep-teal bg-soft-mint text-deep-teal"
                            : "border-outline bg-surface text-on-surface hover:border-primary"
                        }`}
                      >
                        <span className="font-sans text-label-md">
                          {formatLocalWeekday(date)}
                        </span>
                        <span className="font-display text-title-lg tabular-nums">
                          {formatLocalDate(date)}
                        </span>
                        <span className="font-sans text-body-sm tabular-nums">
                          {count} {count === 1 ? "slot" : "slots"}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-col gap-2">
                  <h3 className="font-display text-title-md text-on-surface">
                    2. Choose Time Slot
                  </h3>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {dateSlots.map((slot) => {
                      const active = slot.slotId === selectedSlotId;
                      return (
                        <button
                          key={slot.slotId}
                          type="button"
                          onClick={() => setSelectedSlotId(slot.slotId)}
                          aria-pressed={active}
                          className={`rounded-lg border px-3 py-2.5 font-sans text-label-lg tabular-nums transition-colors ${
                            active
                              ? "border-2 border-deep-teal bg-soft-mint text-deep-teal"
                              : "border-outline bg-surface text-on-surface hover:border-primary"
                          }`}
                        >
                          {formatSlotTime(slot.start)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
          </section>
        </div>

        {/* Summary */}
        <aside className="flex flex-col gap-4 rounded-xl border border-outline bg-surface p-5 lg:sticky lg:top-24 lg:col-span-4 lg:p-6">
          <span className="font-sans text-label-md uppercase tracking-wider text-primary">
            Reschedule Summary
          </span>

          <div className="flex flex-col gap-2 rounded-lg bg-background p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="font-sans text-body-sm text-on-surface-variant">Doctor</span>
              <span className="text-right font-sans text-label-lg text-on-surface">
                {appointment.doctorName}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-sans text-body-sm text-on-surface-variant">Facility</span>
              <span className="text-right font-sans text-label-lg text-on-surface">
                {appointment.clinic}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-sans text-body-sm text-on-surface-variant">New Slot</span>
              <span className="text-right font-sans text-label-lg tabular-nums text-deep-teal">
                {selectedSlot
                  ? `${formatLocalDate(selectedSlot.localDate, { weekday: true })} • ${formatSlotTime(selectedSlot.start)}`
                  : "Select a slot"}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-sans text-body-sm text-on-surface-variant">Fee</span>
              <span className="font-sans text-label-lg tabular-nums text-on-surface">
                {formatCurrency(appointment.fee)}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setConflictMessage(null);
              setErrorMessage(null);
              if (!selectedSlot || rescheduleMutation.isPending) return;
              rescheduleMutation.mutate();
            }}
            disabled={!selectedSlot || rescheduleMutation.isPending}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-deep-teal px-5 py-3 font-sans text-label-lg text-on-primary transition-colors hover:bg-primary disabled:cursor-not-allowed disabled:opacity-70"
          >
            {rescheduleMutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Rescheduling…</span>
              </>
            ) : (
              <>
                <Check className="h-4 w-4" aria-hidden="true" />
                <span>Confirm Reschedule</span>
              </>
            )}
          </button>

          <p className="font-sans text-body-sm text-on-surface-variant">
            Rescheduling is allowed up to 2 times and at least 2 hours before the visit. Your
            original payment remains valid.
          </p>
        </aside>
      </div>
    </div>
  );
}
