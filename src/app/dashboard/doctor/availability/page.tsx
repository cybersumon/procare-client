"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { AlertCircle, CheckCircle2, Pencil, Plus, Trash2 } from "lucide-react";

import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { FormField } from "@/components/ui/form-field";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { doctorApi, type DoctorSlot } from "@/lib/api/doctor";
import { formatSlotTime } from "@/lib/booking";
import {
  dhakaToday,
  formatDoctorDate,
  formatDuration,
  getSlotStateLabel,
  minutesToTime,
  timeToMinutes,
} from "@/lib/doctor";
import { formatCurrency } from "@/lib/utils";

const DURATIONS = [15, 20, 30, 45, 60];

interface SlotFormState {
  localDate: string;
  start: string;
  duration: number;
  fee: string;
  mode: "online" | "in_person";
}

function defaultForm(today: string): SlotFormState {
  return {
    localDate: today,
    start: "18:00",
    duration: 30,
    fee: "",
    mode: "in_person",
  };
}

export default function DoctorAvailabilityPage() {
  const queryClient = useQueryClient();
  const today = dhakaToday();
  const [dateFilter, setDateFilter] = useState(today);
  const [form, setForm] = useState<SlotFormState>(() => defaultForm(today));
  const [formError, setFormError] = useState<string | null>(null);
  const [editing, setEditing] = useState<DoctorSlot | null>(null);
  const [editForm, setEditForm] = useState<SlotFormState>(() => defaultForm(today));
  const [editError, setEditError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DoctorSlot | null>(null);

  const slotsQuery = useQuery({
    queryKey: ["doctor-slots", "availability", dateFilter],
    queryFn: () => doctorApi.slots({ localDate: dateFilter }),
    retry: false,
  });

  const invalidateSlots = () => {
    void queryClient.invalidateQueries({ queryKey: ["doctor-slots"] });
  };

  const createMutation = useMutation({
    mutationFn: (input: {
      localDate: string;
      start: string;
      end: string;
      fee?: number;
      mode: "online" | "in_person";
    }) => doctorApi.createSlot(input),
    onSuccess: () => {
      toast.success("Availability slot published.");
      setFormError(null);
      setForm((current) => ({ ...current, fee: "" }));
      invalidateSlots();
    },
    onError: (error) => {
      const message = getApiErrorMessage(error);
      setFormError(message);
      toast.error(message);
    },
  });

  const updateMutation = useMutation({
    mutationFn: (input: {
      slotId: string;
      localDate: string;
      start: string;
      end: string;
      fee?: number;
      mode: "online" | "in_person";
    }) => {
      const { slotId, ...body } = input;
      return doctorApi.updateSlot(slotId, body);
    },
    onSuccess: () => {
      toast.success("Slot updated.");
      setEditing(null);
      setEditError(null);
      invalidateSlots();
    },
    onError: (error) => {
      const message = getApiErrorMessage(error);
      setEditError(message);
      toast.error(message);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (slotId: string) => doctorApi.deleteSlot(slotId),
    onSuccess: () => {
      toast.success("Slot removed.");
      setDeleteTarget(null);
      invalidateSlots();
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error));
      setDeleteTarget(null);
    },
  });

  const schedules = useMemo(() => slotsQuery.data?.data ?? [], [slotsQuery.data]);
  const slots = useMemo(
    () =>
      schedules
        .flatMap((schedule) => schedule.slots)
        .slice()
        .sort((a, b) => a.start.localeCompare(b.start)),
    [schedules],
  );
  const bookedCount = slots.filter((slot) => slot.state === "booked").length;
  const openCount = slots.filter((slot) => slot.state === "available").length;

  const validate = (state: SlotFormState): { error: string | null; end: string; fee?: number } => {
    if (!state.localDate) return { error: "Please choose a date.", end: "" };
    if (!/^\d{2}:\d{2}$/.test(state.start)) return { error: "Please choose a valid start time.", end: "" };
    const startMinutes = timeToMinutes(state.start);
    const endMinutes = startMinutes + state.duration;
    if (endMinutes > 24 * 60) return { error: "Slot cannot extend past midnight.", end: "" };
    const end = minutesToTime(endMinutes);
    let fee: number | undefined;
    if (state.fee.trim()) {
      const parsed = Number(state.fee);
      if (!Number.isInteger(parsed) || parsed < 100 || parsed > 100_000) {
        return { error: "Fee must be a whole number between 100 and 100,000.", end };
      }
      fee = parsed;
    }
    return { error: null, end, fee };
  };

  const handleCreate = (event: React.FormEvent) => {
    event.preventDefault();
    const result = validate(form);
    if (result.error) {
      setFormError(result.error);
      return;
    }
    setFormError(null);
    createMutation.mutate({
      localDate: form.localDate,
      start: form.start,
      end: result.end,
      ...(result.fee !== undefined ? { fee: result.fee } : {}),
      mode: form.mode,
    });
  };

  const openEdit = (slot: DoctorSlot) => {
    setEditing(slot);
    setEditError(null);
    setEditForm({
      localDate: dateFilter,
      start: slot.start,
      duration: Math.max(10, timeToMinutes(slot.end) - timeToMinutes(slot.start)),
      fee: String(slot.fee),
      mode: slot.mode,
    });
  };

  const handleUpdate = (event: React.FormEvent) => {
    event.preventDefault();
    if (!editing) return;
    const result = validate(editForm);
    if (result.error) {
      setEditError(result.error);
      return;
    }
    setEditError(null);
    updateMutation.mutate({
      slotId: editing.slotId,
      localDate: editForm.localDate,
      start: editForm.start,
      end: result.end,
      ...(result.fee !== undefined ? { fee: result.fee } : {}),
      mode: editForm.mode,
    });
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
          Availability &amp; Time Slots
        </h1>
        <p className="font-sans text-body-md text-on-surface-variant">
          Publish open chamber windows for patient booking. Booked and held slots are locked by the
          backend.
        </p>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Create form */}
        <section className="flex min-w-0 flex-col gap-4 rounded-xl border border-outline bg-surface p-5 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-title-md text-on-surface">Create Availability Slot</h2>
              <p className="font-sans text-body-sm text-on-surface-variant">
                Add an open chamber window for patient booking.
              </p>
            </div>
            <span className="shrink-0 rounded-full border border-mint-accent bg-soft-mint px-2.5 py-0.5 font-sans text-label-md text-deep-teal">
              Chamber Open
            </span>
          </div>

          <form onSubmit={handleCreate} className="flex flex-col gap-3" noValidate>
            <div className="grid grid-cols-2 gap-3">
              <FormField id="slot-date" label="Date" required>
                <input
                  id="slot-date"
                  type="date"
                  value={form.localDate}
                  min={today}
                  onChange={(event) => setForm({ ...form, localDate: event.target.value })}
                  className="rounded-lg border border-outline bg-surface px-3 py-2 font-sans text-body-sm tabular-nums text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </FormField>
              <FormField id="slot-duration" label="Slot Duration" required>
                <select
                  id="slot-duration"
                  value={form.duration}
                  onChange={(event) => setForm({ ...form, duration: Number(event.target.value) })}
                  className="rounded-lg border border-outline bg-surface px-3 py-2 font-sans text-body-sm tabular-nums text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  {DURATIONS.map((minutes) => (
                    <option key={minutes} value={minutes}>
                      {minutes} minutes
                    </option>
                  ))}
                </select>
              </FormField>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <FormField id="slot-start" label="Start Time" required>
                <input
                  id="slot-start"
                  type="time"
                  value={form.start}
                  onChange={(event) => setForm({ ...form, start: event.target.value })}
                  className="rounded-lg border border-outline bg-surface px-3 py-2 font-sans text-body-sm tabular-nums text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </FormField>
              <FormField id="slot-end" label="End Time" hint="Calculated from duration">
                <input
                  id="slot-end"
                  type="time"
                  value={minutesToTime(timeToMinutes(form.start) + form.duration)}
                  readOnly
                  aria-readonly="true"
                  className="rounded-lg border border-outline bg-background px-3 py-2 font-sans text-body-sm tabular-nums text-on-surface-variant"
                />
              </FormField>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <FormField id="slot-fee" label="Consultation Fee" hint="Optional — defaults to profile fee">
                <input
                  id="slot-fee"
                  type="number"
                  min={100}
                  max={100000}
                  step={1}
                  value={form.fee}
                  onChange={(event) => setForm({ ...form, fee: event.target.value })}
                  placeholder="e.g. 800"
                  className="rounded-lg border border-outline bg-surface px-3 py-2 font-sans text-body-sm tabular-nums text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </FormField>
              <FormField id="slot-mode" label="Consultation Mode" required>
                <select
                  id="slot-mode"
                  value={form.mode}
                  onChange={(event) =>
                    setForm({ ...form, mode: event.target.value as "online" | "in_person" })
                  }
                  className="rounded-lg border border-outline bg-surface px-3 py-2 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="in_person">In-person</option>
                  <option value="online">Online</option>
                </select>
              </FormField>
            </div>

            {formError ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-error/40 bg-surface px-3 py-2.5"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-error" aria-hidden="true" />
                <span className="font-sans text-body-sm text-error">{formError}</span>
              </div>
            ) : null}

            <button
              type="submit"
              disabled={createMutation.isPending}
              className="mt-1 flex items-center justify-center gap-2 rounded-full bg-deep-teal py-2.5 font-sans text-label-lg text-on-primary transition-colors hover:bg-primary disabled:opacity-60"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              {createMutation.isPending ? "Publishing…" : "Publish Time Slot"}
            </button>
          </form>

          <div className="rounded-xl border border-mint-accent bg-soft-mint p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-title-md text-deep-teal">Recurring &amp; Bulk Slots</h3>
              <span className="rounded-full border border-outline bg-surface px-2.5 py-0.5 font-sans text-label-md text-deep-teal">
                Proposed
              </span>
            </div>
            <p className="mt-1 font-sans text-body-sm text-on-surface-variant">
              Weekly bulk slot generation is not supported by the current backend. Publish slots
              individually for now.
            </p>
          </div>
        </section>

        {/* Existing slots */}
        <section className="flex min-w-0 flex-col gap-4 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-outline bg-surface p-4">
            <div className="flex flex-col gap-1">
              <label htmlFor="availability-date" className="font-sans text-label-md text-on-surface">
                View date
              </label>
              <input
                id="availability-date"
                type="date"
                value={dateFilter}
                onChange={(event) => setDateFilter(event.target.value || today)}
                className="rounded-lg border border-outline bg-surface px-3 py-2 font-sans text-body-sm tabular-nums text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            <div className="flex flex-col items-end gap-0.5">
              <span className="font-display text-title-md text-on-surface">
                {formatDoctorDate(dateFilter, { weekday: true, year: true })}
              </span>
              <span className="font-sans text-body-sm tabular-nums text-on-surface-variant">
                {bookedCount} booked • {openCount} open
              </span>
            </div>
          </div>

          {slotsQuery.isLoading ? (
            <div className="flex flex-col gap-3">
              <Skeleton className="h-20 w-full rounded-xl" />
              <Skeleton className="h-20 w-full rounded-xl" />
            </div>
          ) : slotsQuery.isError ? (
            <ErrorState
              message={getApiErrorMessage(slotsQuery.error)}
              onRetry={() => void slotsQuery.refetch()}
            />
          ) : slots.length === 0 ? (
            <EmptyState
              title="No slots for this date"
              description="Publish a time slot to open this chamber window for booking."
            />
          ) : (
            <div className="flex flex-col gap-3">
              {slots.map((slot) => {
                const isAvailable = slot.state === "available";
                return (
                  <article
                    key={slot.slotId}
                    className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 ${
                      isAvailable
                        ? "border-mint-accent bg-soft-mint"
                        : "border-outline bg-surface"
                    }`}
                  >
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <span
                        className={`font-sans text-label-md tabular-nums ${
                          isAvailable ? "text-deep-teal" : "text-on-surface-variant"
                        }`}
                      >
                        {formatSlotTime(slot.start)} – {formatSlotTime(slot.end)} •{" "}
                        {formatDuration(slot.start, slot.end)} • {getSlotStateLabel(slot.state)}
                      </span>
                      <span className="font-display text-title-md text-on-surface">
                        {isAvailable ? "Available Slot" : `${getSlotStateLabel(slot.state)} (Locked)`}
                      </span>
                      <span className="font-sans text-body-sm text-on-surface-variant">
                        {slot.mode === "online" ? "Online" : "In-person"} •{" "}
                        {formatCurrency(slot.fee)}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {isAvailable ? (
                        <>
                          <button
                            type="button"
                            onClick={() => openEdit(slot)}
                            className="inline-flex items-center gap-1.5 rounded-full border border-outline bg-surface px-3 py-1.5 font-sans text-label-md text-on-surface transition-colors hover:bg-surface-container"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(slot)}
                            className="inline-flex items-center gap-1.5 rounded-full border border-error/40 bg-surface px-3 py-1.5 font-sans text-label-md text-error transition-colors hover:bg-error/10"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Remove
                          </button>
                        </>
                      ) : (
                        <Link
                          href="/dashboard/doctor/appointments"
                          className="rounded-full border border-outline bg-surface px-3 py-1.5 font-sans text-label-md text-deep-teal"
                        >
                          View Visits
                        </Link>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Edit dialog */}
      {editing ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-midnight-navy/50 p-4 backdrop-blur-sm">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Edit availability slot"
            className="flex w-full max-w-md flex-col gap-4 rounded-2xl border border-outline bg-surface p-5"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-title-lg text-on-surface">Edit Slot</h2>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-lg px-2 py-1 font-sans text-label-md text-on-surface-variant hover:bg-surface-container"
              >
                Close
              </button>
            </div>
            <form onSubmit={handleUpdate} className="flex flex-col gap-3" noValidate>
              <FormField id="edit-date" label="Date" required>
                <input
                  id="edit-date"
                  type="date"
                  value={editForm.localDate}
                  min={today}
                  onChange={(event) => setEditForm({ ...editForm, localDate: event.target.value })}
                  className="rounded-lg border border-outline bg-surface px-3 py-2 font-sans text-body-sm tabular-nums text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </FormField>
              <div className="grid grid-cols-2 gap-3">
                <FormField id="edit-start" label="Start Time" required>
                  <input
                    id="edit-start"
                    type="time"
                    value={editForm.start}
                    onChange={(event) => setEditForm({ ...editForm, start: event.target.value })}
                    className="rounded-lg border border-outline bg-surface px-3 py-2 font-sans text-body-sm tabular-nums text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                </FormField>
                <FormField id="edit-duration" label="Duration" required>
                  <select
                    id="edit-duration"
                    value={editForm.duration}
                    onChange={(event) =>
                      setEditForm({ ...editForm, duration: Number(event.target.value) })
                    }
                    className="rounded-lg border border-outline bg-surface px-3 py-2 font-sans text-body-sm tabular-nums text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
                  >
                    {DURATIONS.map((minutes) => (
                      <option key={minutes} value={minutes}>
                        {minutes} minutes
                      </option>
                    ))}
                  </select>
                </FormField>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <FormField id="edit-fee" label="Fee" required>
                  <input
                    id="edit-fee"
                    type="number"
                    min={100}
                    max={100000}
                    step={1}
                    value={editForm.fee}
                    onChange={(event) => setEditForm({ ...editForm, fee: event.target.value })}
                    className="rounded-lg border border-outline bg-surface px-3 py-2 font-sans text-body-sm tabular-nums text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                </FormField>
                <FormField id="edit-mode" label="Mode" required>
                  <select
                    id="edit-mode"
                    value={editForm.mode}
                    onChange={(event) =>
                      setEditForm({ ...editForm, mode: event.target.value as "online" | "in_person" })
                    }
                    className="rounded-lg border border-outline bg-surface px-3 py-2 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
                  >
                    <option value="in_person">In-person</option>
                    <option value="online">Online</option>
                  </select>
                </FormField>
              </div>
              {editError ? (
                <div role="alert" className="rounded-lg border border-error/40 bg-surface px-3 py-2">
                  <span className="font-sans text-body-sm text-error">{editError}</span>
                </div>
              ) : null}
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="rounded-full border border-outline px-4 py-2 font-sans text-label-md text-on-surface"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updateMutation.isPending}
                  className="inline-flex items-center gap-1.5 rounded-full bg-deep-teal px-4 py-2 font-sans text-label-md text-on-primary disabled:opacity-60"
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  {updateMutation.isPending ? "Saving…" : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Remove availability slot"
        description={
          deleteTarget
            ? `Remove the ${formatSlotTime(deleteTarget.start)} – ${formatSlotTime(
                deleteTarget.end,
              )} slot on ${formatDoctorDate(dateFilter)}? Only available slots can be removed.`
            : ""
        }
        confirmLabel="Remove Slot"
        destructive
        isPending={deleteMutation.isPending}
        onConfirm={() => {
          if (!deleteTarget) return;
          deleteMutation.mutate(deleteTarget.slotId);
        }}
      />
    </div>
  );
}
