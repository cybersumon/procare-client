import type {
  GenerationPreview,
  RecurringSessionInput,
  ScheduleExceptionType,
} from "@/lib/api/doctor";
import { minutesToTime, timeToMinutes } from "@/lib/doctor";

/** সপ্তাহের দিন — 0 = রবিবার … 6 = শনিবার (backend weekday-এর সাথে মিলে)। */
export const WEEKDAY_LABELS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

export const WEEKDAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

export const SLOT_DURATIONS = [10, 15, 20, 30, 45, 60, 90, 120] as const;
export const BUFFER_OPTIONS = [0, 5, 10, 15, 20, 30] as const;

export const EXCEPTION_TYPE_LABELS: Record<ScheduleExceptionType, string> = {
  full_day: "Full-day leave",
  partial_day: "Partial-day unavailable",
  custom_hours: "Custom hours",
};

export function formatWeekday(weekday: number): string {
  return WEEKDAY_LABELS[weekday] ?? "Unknown";
}

/** একটি session window-এ কতগুলো slot তৈরি হবে (duration + buffer হিসাব সহ)। */
export function countSessionSlots(session: {
  start: string;
  end: string;
  slotDurationMinutes: number;
  bufferMinutes: number;
}): number {
  const start = timeToMinutes(session.start);
  const end = timeToMinutes(session.end);
  const step = session.slotDurationMinutes + session.bufferMinutes;
  if (step <= 0 || end <= start) return 0;
  let count = 0;
  for (let cursor = start; cursor + session.slotDurationMinutes <= end; cursor += step) {
    count += 1;
  }
  return count;
}

/** Session window-এর শেষ slot কখন শেষ হবে — preview দেখানোর জন্য। */
export function lastSessionSlotEnd(session: {
  start: string;
  end: string;
  slotDurationMinutes: number;
  bufferMinutes: number;
}): string | null {
  const start = timeToMinutes(session.start);
  const end = timeToMinutes(session.end);
  const step = session.slotDurationMinutes + session.bufferMinutes;
  if (step <= 0 || end <= start) return null;
  let lastEnd: number | null = null;
  for (let cursor = start; cursor + session.slotDurationMinutes <= end; cursor += step) {
    lastEnd = cursor + session.slotDurationMinutes;
  }
  return lastEnd === null ? null : minutesToTime(lastEnd);
}

export interface SessionValidationResult {
  error: string | null;
}

/** একক session window যাচাই — backend নিয়মের সাথে মিলিয়ে। */
export function validateSessionWindow(session: {
  start: string;
  end: string;
  slotDurationMinutes: number;
  bufferMinutes: number;
}): SessionValidationResult {
  if (!/^\d{2}:\d{2}$/.test(session.start) || !/^\d{2}:\d{2}$/.test(session.end)) {
    return { error: "Please choose valid start and end times." };
  }
  const start = timeToMinutes(session.start);
  const end = timeToMinutes(session.end);
  if (end <= start) {
    return { error: "Session end time must be after start time." };
  }
  if (end - start < session.slotDurationMinutes) {
    return { error: "Session window is shorter than the slot duration." };
  }
  if (session.slotDurationMinutes < 10 || session.slotDurationMinutes > 240) {
    return { error: "Slot duration must be between 10 and 240 minutes." };
  }
  if (session.bufferMinutes < 0 || session.bufferMinutes > 60) {
    return { error: "Buffer must be between 0 and 60 minutes." };
  }
  return { error: null };
}

/** একই weekday-এর session গুলো ওভারল্যাপ করে কিনা। */
export function sessionsOverlap(
  sessions: Array<{ start: string; end: string }>,
): boolean {
  const sorted = [...sessions].sort((a, b) => a.start.localeCompare(b.start));
  for (let index = 1; index < sorted.length; index += 1) {
    if (sorted[index].start < sorted[index - 1].end) return true;
  }
  return false;
}

/** সম্পূর্ণ recurring rule যাচাই — session overlap সহ। */
export function validateRecurringRule(input: {
  sessions: Array<{
    start: string;
    end: string;
    slotDurationMinutes: number;
    bufferMinutes: number;
  }>;
  effectiveFrom: string;
  effectiveTo?: string | null;
}): string | null {
  if (input.sessions.length === 0) return "Add at least one working session.";
  for (const session of input.sessions) {
    const result = validateSessionWindow(session);
    if (result.error) return result.error;
  }
  if (sessionsOverlap(input.sessions)) {
    return "Sessions on the same weekday cannot overlap.";
  }
  if (!input.effectiveFrom) return "Please choose an effective start date.";
  if (input.effectiveTo && input.effectiveTo < input.effectiveFrom) {
    return "Effective end date cannot be before the start date.";
  }
  return null;
}

/** Preview summary-এর এক লাইন বর্ণনা। */
export function summarizeGeneration(preview: GenerationPreview): string {
  const parts = [`${preview.totalToCreate} slot(s) will be created`];
  if (preview.totalSkippedExisting > 0) {
    parts.push(`${preview.totalSkippedExisting} already exist`);
  }
  if (preview.totalSkippedException > 0) {
    parts.push(`${preview.totalSkippedException} blocked by leave`);
  }
  if (preview.totalSkippedPast > 0) {
    parts.push(`${preview.totalSkippedPast} in the past`);
  }
  return parts.join(" • ");
}

/** Exception-এর সময়সীমা পাঠযোগ্য রূপে। */
export function formatExceptionWindow(exception: {
  type: ScheduleExceptionType;
  start: string | null;
  end: string | null;
}): string {
  if (exception.type === "full_day") return "All day";
  if (!exception.start || !exception.end) return "—";
  return `${exception.start} – ${exception.end}`;
}

/** Session-এর সংক্ষিপ্ত বিবরণ — rule card-এ দেখানোর জন্য। */
export function formatSessionSummary(session: RecurringSessionInput): string {
  const slots = countSessionSlots(session);
  const buffer = session.bufferMinutes > 0 ? ` • ${session.bufferMinutes}m buffer` : "";
  return `${session.start}–${session.end} • ${session.slotDurationMinutes}m slots (${slots})${buffer}`;
}
