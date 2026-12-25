/**
 * Doctor dashboard-এর shared date/status helper।
 * সব তারিখ Asia/Dhaka অনুযায়ী গণনা করি — browser timezone-এর কারণে দিন সরে না।
 */

/** Asia/Dhaka-তে আজকের localDate "YYYY-MM-DD"। */
export function dhakaToday(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  return parts;
}

/** "YYYY-MM-DD" → UTC Date (শুধু দিন গণনার জন্য, timezone shift এড়াতে)। */
function toUtcDate(localDate: string): Date {
  return new Date(`${localDate}T00:00:00.000Z`);
}

function toLocalDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** localDate-এ দিন যোগ/বিয়োগ। */
export function addDays(localDate: string, days: number): string {
  const date = toUtcDate(localDate);
  date.setUTCDate(date.getUTCDate() + days);
  return toLocalDate(date);
}

/** সপ্তাহের সোমবার (week view-এর শুরু)। */
export function startOfWeek(localDate: string): string {
  const date = toUtcDate(localDate);
  const weekday = date.getUTCDay(); // 0 = Sunday
  const offset = weekday === 0 ? -6 : 1 - weekday;
  date.setUTCDate(date.getUTCDate() + offset);
  return toLocalDate(date);
}

/** মাসের প্রথম দিন। */
export function startOfMonth(localDate: string): string {
  return `${localDate.slice(0, 7)}-01`;
}

/** মাসের শেষ দিন। */
export function endOfMonth(localDate: string): string {
  const date = toUtcDate(startOfMonth(localDate));
  date.setUTCMonth(date.getUTCMonth() + 1);
  date.setUTCDate(0);
  return toLocalDate(date);
}

/** মাস যোগ/বিয়োগ (দিন clamp করে)। */
export function addMonths(localDate: string, months: number): string {
  const date = toUtcDate(startOfMonth(localDate));
  date.setUTCMonth(date.getUTCMonth() + months);
  return toLocalDate(date);
}

/** Month grid — সোমবার শুরু, ৬ সপ্তাহ (৪২ দিন) পর্যন্ত। */
export function buildMonthGrid(localDate: string): string[] {
  const first = startOfWeek(startOfMonth(localDate));
  const days: string[] = [];
  for (let index = 0; index < 42; index += 1) {
    days.push(addDays(first, index));
  }
  return days;
}

/** "2026-12" → "December 2026" */
export function formatMonthLabel(localDate: string): string {
  const date = toUtcDate(localDate);
  if (Number.isNaN(date.getTime())) return localDate;
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC",
    month: "long",
    year: "numeric",
  }).format(date);
}

/** "2026-12-23" → "23 Dec 2026" (weekday সহ optional)। */
export function formatDoctorDate(
  localDate: string,
  options: { weekday?: boolean; year?: boolean } = {},
): string {
  const date = toUtcDate(localDate);
  if (Number.isNaN(date.getTime())) return localDate;
  const formatOptions: Intl.DateTimeFormatOptions = {
    timeZone: "UTC",
    day: "2-digit",
    month: "short",
  };
  if (options.weekday) formatOptions.weekday = "short";
  if (options.year) formatOptions.year = "numeric";
  return new Intl.DateTimeFormat("en-GB", formatOptions).format(date);
}

/** "2026-12-23" → "Wed" */
export function formatDoctorWeekday(localDate: string): string {
  const date = toUtcDate(localDate);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "short" }).format(date);
}

/** "2026-12-23" → "23" (calendar cell-এর দিন সংখ্যা)। */
export function dayOfMonth(localDate: string): string {
  return localDate.slice(8, 10);
}

/** Slot state → ব্যবহারকারী-বান্ধব লেবেল। */
export function getSlotStateLabel(state: string): string {
  if (state === "booked") return "Booked";
  if (state === "held") return "Held";
  return "Available";
}

/** Appointment status → doctor queue-এর tab key। */
export type DoctorAppointmentTab = "all" | "today" | "upcoming" | "pending" | "completed";

/** Doctor appointment-এ permitted next status (backend transition rule)। */
export function nextDoctorStatus(
  status: string,
): { status: "in_progress" | "completed"; label: string } | null {
  if (status === "confirmed") return { status: "in_progress", label: "Start Consultation" };
  if (status === "in_progress") return { status: "completed", label: "Mark as Completed" };
  return null;
}

/** "HH:mm" → মিনিট (duration হিসাবের জন্য)। */
export function timeToMinutes(time: string): number {
  const match = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
  if (!match) return 0;
  return Number(match[1]) * 60 + Number(match[2]);
}

/** মিনিট → "HH:mm" */
export function minutesToTime(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

/** Slot duration লেবেল — "30 min" / "1h 30m"। */
export function formatDuration(start: string, end: string): string {
  const minutes = timeToMinutes(end) - timeToMinutes(start);
  if (minutes <= 0) return "—";
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours}h` : `${hours}h ${rest}m`;
}

/** Doctor analytics-এর appointment distribution (শুধু প্রকৃত appointment ডেটা)। */
export interface DoctorAppointmentStats {
  total: number;
  completed: number;
  cancelled: number;
  byStatus: Record<string, number>;
  byMode: Record<string, number>;
  byFacility: Array<{ facility: string; count: number; percent: number }>;
  uniquePatients: number;
}

/** Appointment list থেকে status/mode/facility distribution গণনা। */
export function computeDoctorAppointmentStats(
  appointments: Array<{
    patientId: string;
    status: string;
    mode: string;
    clinic: string;
  }>,
): DoctorAppointmentStats {
  const byStatus: Record<string, number> = {};
  const byMode: Record<string, number> = {};
  const facilityCounts = new Map<string, number>();
  const patients = new Set<string>();

  for (const appointment of appointments) {
    byStatus[appointment.status] = (byStatus[appointment.status] ?? 0) + 1;
    byMode[appointment.mode] = (byMode[appointment.mode] ?? 0) + 1;
    facilityCounts.set(appointment.clinic, (facilityCounts.get(appointment.clinic) ?? 0) + 1);
    patients.add(appointment.patientId);
  }

  const total = appointments.length;
  const byFacility = Array.from(facilityCounts.entries())
    .map(([facility, count]) => ({
      facility,
      count,
      percent: total > 0 ? Math.round((count / total) * 100) : 0,
    }))
    .sort((a, b) => b.count - a.count);

  return {
    total,
    completed: byStatus.completed ?? 0,
    cancelled: byStatus.cancelled ?? 0,
    byStatus,
    byMode,
    byFacility,
    uniquePatients: patients.size,
  };
}

/** Doctor patient directory-র authorized summary (শুধু assigned appointment থেকে)। */
export interface DoctorPatientSummary {
  patientId: string;
  visitCount: number;
  lastVisitDate: string;
  lastReference: string;
  primaryFacility: string;
  activeAppointmentId: string | null;
  activeAppointmentStatus: string | null;
}

/** Appointment queue থেকে authorized patient summary তৈরি — শুধু নিজের assigned appointments। */
export function summarizeDoctorPatients(
  appointments: Array<{
    id: string;
    patientId: string;
    localDate: string;
    bookingReference: string;
    clinic: string;
    status: string;
  }>,
): DoctorPatientSummary[] {
  const map = new Map<string, DoctorPatientSummary>();
  for (const appointment of appointments) {
    const existing = map.get(appointment.patientId);
    const isActive = ["confirmed", "in_progress"].includes(appointment.status);
    if (!existing) {
      map.set(appointment.patientId, {
        patientId: appointment.patientId,
        visitCount: 1,
        lastVisitDate: appointment.localDate,
        lastReference: appointment.bookingReference,
        primaryFacility: appointment.clinic,
        activeAppointmentId: isActive ? appointment.id : null,
        activeAppointmentStatus: isActive ? appointment.status : null,
      });
      continue;
    }
    existing.visitCount += 1;
    if (appointment.localDate > existing.lastVisitDate) {
      existing.lastVisitDate = appointment.localDate;
      existing.lastReference = appointment.bookingReference;
      existing.primaryFacility = appointment.clinic;
    }
    if (isActive && !existing.activeAppointmentId) {
      existing.activeAppointmentId = appointment.id;
      existing.activeAppointmentStatus = appointment.status;
    }
  }
  return Array.from(map.values()).sort((a, b) => b.lastVisitDate.localeCompare(a.lastVisitDate));
}
