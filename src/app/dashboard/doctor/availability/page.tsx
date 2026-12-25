"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import {
  AlertCircle,
  CalendarOff,
  CheckCircle2,
  Clock,
  Pencil,
  Plus,
  Repeat,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";

import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FormField } from "@/components/ui/form-field";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import {
  doctorApi,
  type DoctorSlot,
  type GenerationPreview,
  type RecurringAvailability,
  type RecurringSessionInput,
  type ScheduleException,
  type ScheduleExceptionType,
} from "@/lib/api/doctor";
import { formatSlotTime } from "@/lib/booking";
import {
  addDays,
  dhakaToday,
  formatDoctorDate,
  formatDuration,
  getSlotStateLabel,
  minutesToTime,
  timeToMinutes,
} from "@/lib/doctor";
import {
  BUFFER_OPTIONS,
  EXCEPTION_TYPE_LABELS,
  SLOT_DURATIONS,
  WEEKDAY_LABELS,
  WEEKDAY_SHORT,
  countSessionSlots,
  formatExceptionWindow,
  formatSessionSummary,
  summarizeGeneration,
  validateRecurringRule,
} from "@/lib/scheduling";
import { formatCurrency } from "@/lib/utils";

const DURATIONS = [15, 20, 30, 45, 60];

/** Recurring rule editor-এর একটি session row (UI state)। */
interface SessionDraft {
  start: string;
  end: string;
  slotDurationMinutes: number;
  bufferMinutes: number;
  mode: "online" | "in_person";
  facilityId: string;
  fee: string;
}

interface RuleDraft {
  weekday: number;
  effectiveFrom: string;
  effectiveTo: string;
  active: boolean;
  sessions: SessionDraft[];
}

function defaultSession(): SessionDraft {
  return {
    start: "09:00",
    end: "12:00",
    slotDurationMinutes: 30,
    bufferMinutes: 0,
    mode: "in_person",
    facilityId: "",
    fee: "",
  };
}

function defaultRuleDraft(today: string): RuleDraft {
  return {
    weekday: 1,
    effectiveFrom: today,
    effectiveTo: "",
    active: true,
    sessions: [defaultSession()],
  };
}

interface ExceptionDraft {
  localDate: string;
  type: ScheduleExceptionType;
  start: string;
  end: string;
  reason: string;
}

function defaultExceptionDraft(today: string): ExceptionDraft {
  return { localDate: today, type: "full_day", start: "14:00", end: "16:00", reason: "" };
}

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

  // ── Recurring schedule state ──
  const [ruleModalOpen, setRuleModalOpen] = useState(false);
  const [ruleDraft, setRuleDraft] = useState<RuleDraft>(() => defaultRuleDraft(today));
  const [ruleError, setRuleError] = useState<string | null>(null);
  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);
  const [deactivateRuleTarget, setDeactivateRuleTarget] = useState<RecurringAvailability | null>(null);

  // ── Slot generation state ──
  const [genFrom, setGenFrom] = useState(today);
  const [genTo, setGenTo] = useState(() => addDays(today, 13));
  const [genError, setGenError] = useState<string | null>(null);
  const [genPreview, setGenPreview] = useState<GenerationPreview | null>(null);

  // ── Exception state ──
  const [exceptionDraft, setExceptionDraft] = useState<ExceptionDraft>(() =>
    defaultExceptionDraft(today),
  );
  const [exceptionError, setExceptionError] = useState<string | null>(null);
  const [editingExceptionId, setEditingExceptionId] = useState<string | null>(null);
  const [deleteExceptionTarget, setDeleteExceptionTarget] = useState<ScheduleException | null>(null);

  const slotsQuery = useQuery({
    queryKey: ["doctor-slots", "availability", dateFilter],
    queryFn: () => doctorApi.slots({ localDate: dateFilter }),
    retry: false,
  });

  const recurringQuery = useQuery({
    queryKey: ["doctor-recurring-availability"],
    queryFn: () => doctorApi.recurringAvailability(),
    retry: false,
  });

  const facilitiesQuery = useQuery({
    queryKey: ["doctor-scheduling-facilities"],
    queryFn: () => doctorApi.schedulingFacilities(),
    retry: false,
  });

  const exceptionsQuery = useQuery({
    queryKey: ["doctor-schedule-exceptions"],
    queryFn: () => doctorApi.scheduleExceptions({ from: today }),
    retry: false,
  });

  const invalidateSlots = () => {
    void queryClient.invalidateQueries({ queryKey: ["doctor-slots"] });
  };
  const invalidateRecurring = () => {
    void queryClient.invalidateQueries({ queryKey: ["doctor-recurring-availability"] });
  };
  const invalidateExceptions = () => {
    void queryClient.invalidateQueries({ queryKey: ["doctor-schedule-exceptions"] });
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

  // ── Recurring rule mutations ──
  const saveRuleMutation = useMutation({
    mutationFn: (input: {
      id: string | null;
      body: {
        weekday: number;
        sessions: RecurringSessionInput[];
        effectiveFrom: string;
        effectiveTo?: string | null;
        active?: boolean;
      };
    }) =>
      input.id
        ? doctorApi.updateRecurringAvailability(input.id, input.body)
        : doctorApi.saveRecurringAvailability(input.body),
    onSuccess: () => {
      toast.success(editingRuleId ? "Schedule updated." : "Weekly schedule saved.");
      setRuleModalOpen(false);
      setRuleError(null);
      setEditingRuleId(null);
      invalidateRecurring();
    },
    onError: (error) => {
      const message = getApiErrorMessage(error);
      setRuleError(message);
      toast.error(message);
    },
  });

  const deactivateRuleMutation = useMutation({
    mutationFn: (id: string) => doctorApi.deactivateRecurringAvailability(id),
    onSuccess: () => {
      toast.success("Weekly schedule deactivated.");
      setDeactivateRuleTarget(null);
      invalidateRecurring();
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error));
      setDeactivateRuleTarget(null);
    },
  });

  // ── Generation mutations ──
  const previewMutation = useMutation({
    mutationFn: (body: { from: string; to: string }) => doctorApi.previewSlotGeneration(body),
    onSuccess: (result) => {
      setGenError(null);
      setGenPreview(result.data);
    },
    onError: (error) => {
      const message = getApiErrorMessage(error);
      setGenError(message);
      toast.error(message);
    },
  });

  const generateMutation = useMutation({
    mutationFn: (body: { from: string; to: string }) => doctorApi.generateSlots(body),
    onSuccess: (result) => {
      toast.success(
        `${result.data.created} slot(s) generated${
          result.data.skippedExisting > 0 ? `, ${result.data.skippedExisting} skipped` : ""
        }.`,
      );
      setGenPreview(null);
      setGenError(null);
      invalidateSlots();
    },
    onError: (error) => {
      const message = getApiErrorMessage(error);
      setGenError(message);
      toast.error(message);
    },
  });

  // ── Exception mutations ──
  const saveExceptionMutation = useMutation({
    mutationFn: (input: {
      id: string | null;
      body: Parameters<typeof doctorApi.createScheduleException>[0];
    }) =>
      input.id
        ? doctorApi.updateScheduleException(input.id, input.body)
        : doctorApi.createScheduleException(input.body),
    onSuccess: () => {
      toast.success(editingExceptionId ? "Exception updated." : "Leave saved.");
      setExceptionError(null);
      setEditingExceptionId(null);
      setExceptionDraft(defaultExceptionDraft(today));
      invalidateExceptions();
    },
    onError: (error) => {
      const message = getApiErrorMessage(error);
      setExceptionError(message);
      toast.error(message);
    },
  });

  const deleteExceptionMutation = useMutation({
    mutationFn: (id: string) => doctorApi.deleteScheduleException(id),
    onSuccess: () => {
      toast.success("Exception removed.");
      setDeleteExceptionTarget(null);
      invalidateExceptions();
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error));
      setDeleteExceptionTarget(null);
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

  const recurringRules = useMemo(() => recurringQuery.data?.data ?? [], [recurringQuery.data]);
  const facilities = useMemo(() => facilitiesQuery.data?.data ?? [], [facilitiesQuery.data]);
  const exceptions = useMemo(() => exceptionsQuery.data?.data ?? [], [exceptionsQuery.data]);

  const facilityName = (facilityId: string | null) => {
    if (!facilityId) return "Doctor's chamber";
    return facilities.find((facility) => facility.id === facilityId)?.name ?? "Facility";
  };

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

  // ── Recurring rule handlers ──
  const openNewRule = () => {
    setEditingRuleId(null);
    setRuleError(null);
    setRuleDraft(defaultRuleDraft(today));
    setRuleModalOpen(true);
  };

  const openEditRule = (rule: RecurringAvailability) => {
    setEditingRuleId(rule.id);
    setRuleError(null);
    setRuleDraft({
      weekday: rule.weekday,
      effectiveFrom: rule.effectiveFrom,
      effectiveTo: rule.effectiveTo ?? "",
      active: rule.active,
      sessions:
        rule.sessions.length > 0
          ? rule.sessions.map((session) => ({
              start: session.start,
              end: session.end,
              slotDurationMinutes: session.slotDurationMinutes,
              bufferMinutes: session.bufferMinutes,
              mode: session.mode,
              facilityId: session.facilityId ?? "",
              fee: session.fee !== null ? String(session.fee) : "",
            }))
          : [defaultSession()],
    });
    setRuleModalOpen(true);
  };

  const updateSession = (index: number, patch: Partial<SessionDraft>) => {
    setRuleDraft((current) => ({
      ...current,
      sessions: current.sessions.map((session, i) =>
        i === index ? { ...session, ...patch } : session,
      ),
    }));
  };

  const addSession = () => {
    setRuleDraft((current) => ({ ...current, sessions: [...current.sessions, defaultSession()] }));
  };

  const removeSession = (index: number) => {
    setRuleDraft((current) => ({
      ...current,
      sessions: current.sessions.filter((_, i) => i !== index),
    }));
  };

  const handleSaveRule = (event: React.FormEvent) => {
    event.preventDefault();
    const validationError = validateRecurringRule({
      sessions: ruleDraft.sessions,
      effectiveFrom: ruleDraft.effectiveFrom,
      effectiveTo: ruleDraft.effectiveTo || null,
    });
    if (validationError) {
      setRuleError(validationError);
      return;
    }

    // Fee যাচাই — খালি হলে null, নাহলে 100–100000।
    const sessions: RecurringSessionInput[] = [];
    for (const session of ruleDraft.sessions) {
      let fee: number | null = null;
      if (session.fee.trim()) {
        const parsed = Number(session.fee);
        if (!Number.isInteger(parsed) || parsed < 100 || parsed > 100_000) {
          setRuleError("Session fee must be a whole number between 100 and 100,000.");
          return;
        }
        fee = parsed;
      }
      sessions.push({
        start: session.start,
        end: session.end,
        slotDurationMinutes: session.slotDurationMinutes,
        bufferMinutes: session.bufferMinutes,
        mode: session.mode,
        facilityId: session.facilityId || null,
        fee,
      });
    }

    setRuleError(null);
    saveRuleMutation.mutate({
      id: editingRuleId,
      body: {
        weekday: ruleDraft.weekday,
        sessions,
        effectiveFrom: ruleDraft.effectiveFrom,
        effectiveTo: ruleDraft.effectiveTo || null,
        active: ruleDraft.active,
      },
    });
  };

  // ── Generation handlers ──
  const handlePreview = () => {
    setGenError(null);
    if (!genFrom || !genTo) {
      setGenError("Please choose both start and end dates.");
      return;
    }
    if (genTo < genFrom) {
      setGenError("End date cannot be before start date.");
      return;
    }
    previewMutation.mutate({ from: genFrom, to: genTo });
  };

  const handleGenerate = () => {
    if (!genPreview) return;
    generateMutation.mutate({ from: genPreview.from, to: genPreview.to });
  };

  // ── Exception handlers ──
  const handleSaveException = (event: React.FormEvent) => {
    event.preventDefault();
    if (!exceptionDraft.localDate) {
      setExceptionError("Please choose a date.");
      return;
    }
    if (exceptionDraft.reason.trim().length < 3) {
      setExceptionError("Please provide a reason of at least 3 characters.");
      return;
    }
    if (exceptionDraft.type !== "full_day") {
      if (!exceptionDraft.start || !exceptionDraft.end) {
        setExceptionError("Please choose start and end times.");
        return;
      }
      if (timeToMinutes(exceptionDraft.end) <= timeToMinutes(exceptionDraft.start)) {
        setExceptionError("End time must be after start time.");
        return;
      }
    }

    setExceptionError(null);
    saveExceptionMutation.mutate({
      id: editingExceptionId,
      body: {
        localDate: exceptionDraft.localDate,
        type: exceptionDraft.type,
        start: exceptionDraft.type === "full_day" ? null : exceptionDraft.start,
        end: exceptionDraft.type === "full_day" ? null : exceptionDraft.end,
        reason: exceptionDraft.reason.trim(),
      },
    });
  };

  const openEditException = (exception: ScheduleException) => {
    setEditingExceptionId(exception.id);
    setExceptionError(null);
    setExceptionDraft({
      localDate: exception.localDate,
      type: exception.type,
      start: exception.start ?? "14:00",
      end: exception.end ?? "16:00",
      reason: exception.reason,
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

      {/* ── Weekly recurring availability ── */}
      <section className="flex min-w-0 flex-col gap-4 rounded-xl border border-outline bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-soft-mint text-deep-teal">
              <Repeat className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-display text-title-md text-on-surface">Weekly Recurring Schedule</h2>
              <p className="font-sans text-body-sm text-on-surface-variant">
                Define working sessions per weekday. Slots are generated only when you confirm.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={openNewRule}
            className="inline-flex items-center gap-1.5 rounded-full bg-deep-teal px-4 py-2 font-sans text-label-md text-on-primary transition-colors hover:bg-primary"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Weekly Schedule
          </button>
        </div>

        {recurringQuery.isLoading ? (
          <div className="flex flex-col gap-3">
            <Skeleton className="h-20 w-full rounded-xl" />
            <Skeleton className="h-20 w-full rounded-xl" />
          </div>
        ) : recurringQuery.isError ? (
          <ErrorState
            message={getApiErrorMessage(recurringQuery.error)}
            onRetry={() => void recurringQuery.refetch()}
          />
        ) : recurringRules.length === 0 ? (
          <EmptyState
            title="No weekly schedule yet"
            description="Add a weekly schedule to define your regular working sessions, then generate slots for a date range."
          />
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {recurringRules.map((rule) => (
              <article
                key={rule.id}
                className={`flex flex-col gap-3 rounded-xl border p-4 ${
                  rule.active ? "border-mint-accent bg-soft-mint" : "border-outline bg-background"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-col gap-0.5">
                    <span className="font-display text-title-md text-on-surface">
                      {WEEKDAY_LABELS[rule.weekday] ?? "Unknown day"}
                    </span>
                    <span className="font-sans text-body-sm tabular-nums text-on-surface-variant">
                      {rule.effectiveFrom}
                      {rule.effectiveTo ? ` → ${rule.effectiveTo}` : " → ongoing"}
                    </span>
                  </div>
                  <span
                    className={`shrink-0 rounded-full border px-2.5 py-0.5 font-sans text-label-md ${
                      rule.active
                        ? "border-mint-accent bg-surface text-deep-teal"
                        : "border-outline bg-surface text-on-surface-variant"
                    }`}
                  >
                    {rule.active ? "Active" : "Inactive"}
                  </span>
                </div>

                <ul className="flex flex-col gap-1.5">
                  {rule.sessions.map((session) => (
                    <li
                      key={session.sessionId}
                      className="flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded-lg bg-surface px-3 py-2 font-sans text-body-sm text-on-surface"
                    >
                      <Clock className="h-3.5 w-3.5 text-deep-teal" aria-hidden="true" />
                      <span className="tabular-nums">{formatSessionSummary(session)}</span>
                      <span className="text-on-surface-variant">
                        • {session.mode === "online" ? "Online" : "In-person"} •{" "}
                        {facilityName(session.facilityId)}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEditRule(rule)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-outline bg-surface px-3 py-1.5 font-sans text-label-md text-on-surface transition-colors hover:bg-surface-container"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    Edit
                  </button>
                  {rule.active ? (
                    <button
                      type="button"
                      onClick={() => setDeactivateRuleTarget(rule)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-error/40 bg-surface px-3 py-1.5 font-sans text-label-md text-error transition-colors hover:bg-error/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Deactivate
                    </button>
                  ) : null}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* ── Slot generation ── */}
      <section className="flex min-w-0 flex-col gap-4 rounded-xl border border-outline bg-surface p-5">
        <div className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-soft-mint text-deep-teal">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-display text-title-md text-on-surface">Generate Slots</h2>
            <p className="font-sans text-body-sm text-on-surface-variant">
              Preview first, then confirm. Existing, booked, held and leave-blocked slots are never
              overwritten.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <FormField id="gen-from" label="From date" required>
            <input
              id="gen-from"
              type="date"
              value={genFrom}
              min={today}
              onChange={(event) => setGenFrom(event.target.value)}
              className="rounded-lg border border-outline bg-surface px-3 py-2 font-sans text-body-sm tabular-nums text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </FormField>
          <FormField id="gen-to" label="To date" required hint="Maximum 60 days">
            <input
              id="gen-to"
              type="date"
              value={genTo}
              min={genFrom || today}
              onChange={(event) => setGenTo(event.target.value)}
              className="rounded-lg border border-outline bg-surface px-3 py-2 font-sans text-body-sm tabular-nums text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </FormField>
          <div className="flex items-end">
            <button
              type="button"
              onClick={handlePreview}
              disabled={previewMutation.isPending}
              className="w-full rounded-full border border-deep-teal bg-surface px-4 py-2 font-sans text-label-md text-deep-teal transition-colors hover:bg-soft-mint disabled:opacity-60"
            >
              {previewMutation.isPending ? "Calculating…" : "Preview Slots"}
            </button>
          </div>
        </div>

        {genError ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-error/40 bg-surface px-3 py-2.5"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-error" aria-hidden="true" />
            <span className="font-sans text-body-sm text-error">{genError}</span>
          </div>
        ) : null}

        {genPreview ? (
          <div className="flex flex-col gap-3 rounded-xl border border-mint-accent bg-soft-mint p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-display text-title-md text-deep-teal">
                {summarizeGeneration(genPreview)}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setGenPreview(null)}
                  className="rounded-full border border-outline bg-surface px-3 py-1.5 font-sans text-label-md text-on-surface"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleGenerate}
                  disabled={generateMutation.isPending || genPreview.totalToCreate === 0}
                  className="inline-flex items-center gap-1.5 rounded-full bg-deep-teal px-4 py-1.5 font-sans text-label-md text-on-primary disabled:opacity-60"
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  {generateMutation.isPending
                    ? "Generating…"
                    : `Generate ${genPreview.totalToCreate} Slot(s)`}
                </button>
              </div>
            </div>
            <div className="max-h-56 overflow-y-auto rounded-lg border border-outline bg-surface">
              <table className="w-full text-left font-sans text-body-sm">
                <thead className="sticky top-0 bg-surface-container text-label-md text-on-surface-variant">
                  <tr>
                    <th className="px-3 py-2">Date</th>
                    <th className="px-3 py-2 text-right">Create</th>
                    <th className="px-3 py-2 text-right">Existing</th>
                    <th className="px-3 py-2 text-right">Leave</th>
                    <th className="px-3 py-2 text-right">Past</th>
                  </tr>
                </thead>
                <tbody>
                  {genPreview.days
                    .filter(
                      (day) =>
                        day.toCreate > 0 ||
                        day.skippedExisting > 0 ||
                        day.skippedException > 0 ||
                        day.skippedPast > 0,
                    )
                    .map((day) => (
                      <tr key={day.localDate} className="border-t border-outline">
                        <td className="px-3 py-1.5 tabular-nums text-on-surface">{day.localDate}</td>
                        <td className="px-3 py-1.5 text-right tabular-nums text-deep-teal">
                          {day.toCreate}
                        </td>
                        <td className="px-3 py-1.5 text-right tabular-nums text-on-surface-variant">
                          {day.skippedExisting}
                        </td>
                        <td className="px-3 py-1.5 text-right tabular-nums text-on-surface-variant">
                          {day.skippedException}
                        </td>
                        <td className="px-3 py-1.5 text-right tabular-nums text-on-surface-variant">
                          {day.skippedPast}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}
      </section>

      {/* ── Leave & exceptions ── */}
      <section className="flex min-w-0 flex-col gap-4 rounded-xl border border-outline bg-surface p-5">
        <div className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-soft-mint text-deep-teal">
            <CalendarOff className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-display text-title-md text-on-surface">Leave &amp; Exceptions</h2>
            <p className="font-sans text-body-sm text-on-surface-variant">
              Block a full day, part of a day, or set custom hours. Existing appointments are never
              cancelled automatically.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form onSubmit={handleSaveException} className="flex flex-col gap-3 lg:col-span-5" noValidate>
            <div className="grid grid-cols-2 gap-3">
              <FormField id="exception-date" label="Date" required>
                <input
                  id="exception-date"
                  type="date"
                  value={exceptionDraft.localDate}
                  min={today}
                  onChange={(event) =>
                    setExceptionDraft({ ...exceptionDraft, localDate: event.target.value })
                  }
                  className="rounded-lg border border-outline bg-surface px-3 py-2 font-sans text-body-sm tabular-nums text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </FormField>
              <FormField id="exception-type" label="Type" required>
                <select
                  id="exception-type"
                  value={exceptionDraft.type}
                  onChange={(event) =>
                    setExceptionDraft({
                      ...exceptionDraft,
                      type: event.target.value as ScheduleExceptionType,
                    })
                  }
                  className="rounded-lg border border-outline bg-surface px-3 py-2 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  {(Object.keys(EXCEPTION_TYPE_LABELS) as ScheduleExceptionType[]).map((type) => (
                    <option key={type} value={type}>
                      {EXCEPTION_TYPE_LABELS[type]}
                    </option>
                  ))}
                </select>
              </FormField>
            </div>

            {exceptionDraft.type !== "full_day" ? (
              <div className="grid grid-cols-2 gap-3">
                <FormField id="exception-start" label="Start time" required>
                  <input
                    id="exception-start"
                    type="time"
                    value={exceptionDraft.start}
                    onChange={(event) =>
                      setExceptionDraft({ ...exceptionDraft, start: event.target.value })
                    }
                    className="rounded-lg border border-outline bg-surface px-3 py-2 font-sans text-body-sm tabular-nums text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                </FormField>
                <FormField id="exception-end" label="End time" required>
                  <input
                    id="exception-end"
                    type="time"
                    value={exceptionDraft.end}
                    onChange={(event) =>
                      setExceptionDraft({ ...exceptionDraft, end: event.target.value })
                    }
                    className="rounded-lg border border-outline bg-surface px-3 py-2 font-sans text-body-sm tabular-nums text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                </FormField>
              </div>
            ) : null}

            <FormField id="exception-reason" label="Reason" required>
              <input
                id="exception-reason"
                type="text"
                value={exceptionDraft.reason}
                maxLength={300}
                onChange={(event) =>
                  setExceptionDraft({ ...exceptionDraft, reason: event.target.value })
                }
                placeholder="e.g. Annual leave, conference"
                className="rounded-lg border border-outline bg-surface px-3 py-2 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </FormField>

            {exceptionError ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-error/40 bg-surface px-3 py-2.5"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-error" aria-hidden="true" />
                <span className="font-sans text-body-sm text-error">{exceptionError}</span>
              </div>
            ) : null}

            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={saveExceptionMutation.isPending}
                className="inline-flex items-center gap-1.5 rounded-full bg-deep-teal px-4 py-2 font-sans text-label-md text-on-primary transition-colors hover:bg-primary disabled:opacity-60"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                {saveExceptionMutation.isPending
                  ? "Saving…"
                  : editingExceptionId
                    ? "Update Exception"
                    : "Save Leave"}
              </button>
              {editingExceptionId ? (
                <button
                  type="button"
                  onClick={() => {
                    setEditingExceptionId(null);
                    setExceptionError(null);
                    setExceptionDraft(defaultExceptionDraft(today));
                  }}
                  className="rounded-full border border-outline px-4 py-2 font-sans text-label-md text-on-surface"
                >
                  Cancel
                </button>
              ) : null}
            </div>
          </form>

          <div className="flex min-w-0 flex-col gap-3 lg:col-span-7">
            {exceptionsQuery.isLoading ? (
              <Skeleton className="h-20 w-full rounded-xl" />
            ) : exceptionsQuery.isError ? (
              <ErrorState
                message={getApiErrorMessage(exceptionsQuery.error)}
                onRetry={() => void exceptionsQuery.refetch()}
              />
            ) : exceptions.length === 0 ? (
              <EmptyState
                title="No upcoming leave"
                description="Saved leave and custom-hour exceptions will appear here."
              />
            ) : (
              <div className="flex flex-col gap-2">
                {exceptions.map((exception) => (
                  <article
                    key={exception.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-outline bg-background p-3"
                  >
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <span className="font-sans text-label-md tabular-nums text-on-surface">
                        {formatDoctorDate(exception.localDate, { weekday: true, year: true })} •{" "}
                        {EXCEPTION_TYPE_LABELS[exception.type]}
                      </span>
                      <span className="font-sans text-body-sm text-on-surface-variant">
                        {formatExceptionWindow(exception)} • {exception.reason}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEditException(exception)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-outline bg-surface px-3 py-1.5 font-sans text-label-md text-on-surface transition-colors hover:bg-surface-container"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteExceptionTarget(exception)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-error/40 bg-surface px-3 py-1.5 font-sans text-label-md text-error transition-colors hover:bg-error/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Remove
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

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

      {/* ── Weekly schedule modal ── */}
      <Dialog open={ruleModalOpen} onOpenChange={(open) => !open && setRuleModalOpen(false)}>
        <DialogContent className="max-h-[88vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingRuleId ? "Edit Weekly Schedule" : "Add Weekly Schedule"}</DialogTitle>
            <DialogDescription>
              Choose a weekday and one or more working sessions. Sessions on the same weekday cannot
              overlap.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveRule} className="flex flex-col gap-4" noValidate>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <FormField id="rule-weekday" label="Weekday" required>
                <select
                  id="rule-weekday"
                  value={ruleDraft.weekday}
                  onChange={(event) =>
                    setRuleDraft({ ...ruleDraft, weekday: Number(event.target.value) })
                  }
                  className="rounded-lg border border-outline bg-surface px-3 py-2 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  {WEEKDAY_LABELS.map((label, index) => (
                    <option key={label} value={index}>
                      {label}
                    </option>
                  ))}
                </select>
              </FormField>
              <FormField id="rule-from" label="Effective from" required>
                <input
                  id="rule-from"
                  type="date"
                  value={ruleDraft.effectiveFrom}
                  onChange={(event) =>
                    setRuleDraft({ ...ruleDraft, effectiveFrom: event.target.value })
                  }
                  className="rounded-lg border border-outline bg-surface px-3 py-2 font-sans text-body-sm tabular-nums text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </FormField>
              <FormField id="rule-to" label="Effective to" hint="Optional">
                <input
                  id="rule-to"
                  type="date"
                  value={ruleDraft.effectiveTo}
                  min={ruleDraft.effectiveFrom}
                  onChange={(event) =>
                    setRuleDraft({ ...ruleDraft, effectiveTo: event.target.value })
                  }
                  className="rounded-lg border border-outline bg-surface px-3 py-2 font-sans text-body-sm tabular-nums text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </FormField>
            </div>

            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="font-sans text-label-lg text-on-surface">Working sessions</span>
                <button
                  type="button"
                  onClick={addSession}
                  className="inline-flex items-center gap-1.5 rounded-full border border-outline px-3 py-1.5 font-sans text-label-md text-deep-teal transition-colors hover:bg-soft-mint"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add Session
                </button>
              </div>

              {ruleDraft.sessions.map((session, index) => (
                <div
                  key={index}
                  className="flex flex-col gap-3 rounded-xl border border-outline bg-background p-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-sans text-label-md text-on-surface-variant">
                      Session {index + 1} • {countSessionSlots(session)} slot(s)
                    </span>
                    {ruleDraft.sessions.length > 1 ? (
                      <button
                        type="button"
                        onClick={() => removeSession(index)}
                        aria-label={`Remove session ${index + 1}`}
                        className="rounded-full p-1 text-error transition-colors hover:bg-error/10"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    ) : null}
                  </div>

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <FormField id={`session-start-${index}`} label="Start" required>
                      <input
                        id={`session-start-${index}`}
                        type="time"
                        value={session.start}
                        onChange={(event) => updateSession(index, { start: event.target.value })}
                        className="rounded-lg border border-outline bg-surface px-3 py-2 font-sans text-body-sm tabular-nums text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
                      />
                    </FormField>
                    <FormField id={`session-end-${index}`} label="End" required>
                      <input
                        id={`session-end-${index}`}
                        type="time"
                        value={session.end}
                        onChange={(event) => updateSession(index, { end: event.target.value })}
                        className="rounded-lg border border-outline bg-surface px-3 py-2 font-sans text-body-sm tabular-nums text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
                      />
                    </FormField>
                    <FormField id={`session-duration-${index}`} label="Slot duration" required>
                      <select
                        id={`session-duration-${index}`}
                        value={session.slotDurationMinutes}
                        onChange={(event) =>
                          updateSession(index, { slotDurationMinutes: Number(event.target.value) })
                        }
                        className="rounded-lg border border-outline bg-surface px-3 py-2 font-sans text-body-sm tabular-nums text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
                      >
                        {SLOT_DURATIONS.map((minutes) => (
                          <option key={minutes} value={minutes}>
                            {minutes} min
                          </option>
                        ))}
                      </select>
                    </FormField>
                    <FormField id={`session-buffer-${index}`} label="Buffer">
                      <select
                        id={`session-buffer-${index}`}
                        value={session.bufferMinutes}
                        onChange={(event) =>
                          updateSession(index, { bufferMinutes: Number(event.target.value) })
                        }
                        className="rounded-lg border border-outline bg-surface px-3 py-2 font-sans text-body-sm tabular-nums text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
                      >
                        {BUFFER_OPTIONS.map((minutes) => (
                          <option key={minutes} value={minutes}>
                            {minutes} min
                          </option>
                        ))}
                      </select>
                    </FormField>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <FormField id={`session-mode-${index}`} label="Mode" required>
                      <select
                        id={`session-mode-${index}`}
                        value={session.mode}
                        onChange={(event) =>
                          updateSession(index, {
                            mode: event.target.value as "online" | "in_person",
                          })
                        }
                        className="rounded-lg border border-outline bg-surface px-3 py-2 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
                      >
                        <option value="in_person">In-person</option>
                        <option value="online">Online</option>
                      </select>
                    </FormField>
                    <FormField id={`session-facility-${index}`} label="Facility">
                      <select
                        id={`session-facility-${index}`}
                        value={session.facilityId}
                        onChange={(event) =>
                          updateSession(index, { facilityId: event.target.value })
                        }
                        className="rounded-lg border border-outline bg-surface px-3 py-2 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
                      >
                        <option value="">Doctor&apos;s chamber</option>
                        {facilities.map((facility) => (
                          <option key={facility.id} value={facility.id}>
                            {facility.name}
                          </option>
                        ))}
                      </select>
                    </FormField>
                    <FormField id={`session-fee-${index}`} label="Fee" hint="Optional">
                      <input
                        id={`session-fee-${index}`}
                        type="number"
                        min={100}
                        max={100000}
                        step={1}
                        value={session.fee}
                        onChange={(event) => updateSession(index, { fee: event.target.value })}
                        placeholder="Profile fee"
                        className="rounded-lg border border-outline bg-surface px-3 py-2 font-sans text-body-sm tabular-nums text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
                      />
                    </FormField>
                  </div>
                </div>
              ))}
            </div>

            {ruleError ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-error/40 bg-surface px-3 py-2.5"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-error" aria-hidden="true" />
                <span className="font-sans text-body-sm text-error">{ruleError}</span>
              </div>
            ) : null}

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setRuleModalOpen(false)}
                className="rounded-full border border-outline px-4 py-2 font-sans text-label-md text-on-surface"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saveRuleMutation.isPending}
                className="inline-flex items-center gap-1.5 rounded-full bg-deep-teal px-4 py-2 font-sans text-label-md text-on-primary disabled:opacity-60"
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                {saveRuleMutation.isPending ? "Saving…" : "Save Schedule"}
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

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

      <ConfirmDialog
        open={Boolean(deactivateRuleTarget)}
        onOpenChange={(open) => {
          if (!open) setDeactivateRuleTarget(null);
        }}
        title="Deactivate weekly schedule"
        description={
          deactivateRuleTarget
            ? `Deactivate the ${WEEKDAY_SHORT[deactivateRuleTarget.weekday]} schedule? Existing slots and appointments are not affected.`
            : ""
        }
        confirmLabel="Deactivate"
        destructive
        isPending={deactivateRuleMutation.isPending}
        onConfirm={() => {
          if (!deactivateRuleTarget) return;
          deactivateRuleMutation.mutate(deactivateRuleTarget.id);
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteExceptionTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteExceptionTarget(null);
        }}
        title="Remove schedule exception"
        description={
          deleteExceptionTarget
            ? `Remove the ${EXCEPTION_TYPE_LABELS[deleteExceptionTarget.type]} on ${formatDoctorDate(
                deleteExceptionTarget.localDate,
              )}? Existing appointments are not affected.`
            : ""
        }
        confirmLabel="Remove Exception"
        destructive
        isPending={deleteExceptionMutation.isPending}
        onConfirm={() => {
          if (!deleteExceptionTarget) return;
          deleteExceptionMutation.mutate(deleteExceptionTarget.id);
        }}
      />
    </div>
  );
}
