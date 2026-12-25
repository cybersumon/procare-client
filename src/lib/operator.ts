import type { PublicDoctor } from "@/lib/api/types";
import { formatSlotTime } from "@/lib/booking";
import { formatDoctorWeekday } from "@/lib/doctor";

/** Operator-এর assigned facility-তে affiliated doctor + affiliation context। */
export interface OperatorDoctorAffiliation {
  doctor: PublicDoctor;
  facilities: Array<{ id: string; name: string }>;
}

/**
 * একাধিক assigned facility-র doctor list একত্র করে dedupe করে।
 * একই doctor একাধিক facility-তে affiliated থাকলে সব facility দেখাই।
 */
export function mergeAffiliatedDoctors(
  entries: Array<{ facilityId: string; facilityName: string; doctors: PublicDoctor[] }>,
): OperatorDoctorAffiliation[] {
  const map = new Map<string, OperatorDoctorAffiliation>();
  for (const entry of entries) {
    for (const doctor of entry.doctors) {
      const existing = map.get(doctor.id);
      if (!existing) {
        map.set(doctor.id, {
          doctor,
          facilities: [{ id: entry.facilityId, name: entry.facilityName }],
        });
        continue;
      }
      if (!existing.facilities.some((item) => item.id === entry.facilityId)) {
        existing.facilities.push({ id: entry.facilityId, name: entry.facilityName });
      }
    }
  }
  return Array.from(map.values()).sort((a, b) => a.doctor.name.localeCompare(b.doctor.name));
}

/** Slot list থেকে weekday ও সময়ের সারসংক্ষেপ — শুধু প্রকৃত slot ডেটা। */
export function summarizeSlotSchedule(
  slots: Array<{ localDate: string; start: string; end: string }>,
): string {
  if (slots.length === 0) return "No published slots";
  const weekdays = Array.from(new Set(slots.map((slot) => formatDoctorWeekday(slot.localDate))));
  const sorted = slots.slice().sort((a, b) => a.start.localeCompare(b.start));
  return `${weekdays.join(", ")} • ${formatSlotTime(sorted[0].start)} – ${formatSlotTime(
    sorted[sorted.length - 1].end,
  )}`;
}

/** Department-ভিত্তিক affiliated doctor count (doctor.specialty মিলিয়ে)। */
export function countDoctorsByDepartment(
  departments: Array<{ id: string; specialty: string }>,
  doctors: PublicDoctor[],
): Array<{ id: string; specialty: string; doctorCount: number }> {
  return departments.map((department) => {
    const needle = department.specialty.trim().toLowerCase();
    const doctorCount = doctors.filter((doctor) => {
      const specialty = doctor.specialty.trim().toLowerCase();
      return specialty === needle || specialty.includes(needle) || needle.includes(specialty);
    }).length;
    return { id: department.id, specialty: department.specialty, doctorCount };
  });
}

/** Operator appointment-এর যে field গুলো breakdown-এ লাগে (clinical data নয়)। */
export interface OperatorAppointmentLike {
  status: string;
  mode: string;
  doctorId: string;
  doctorName: string;
  paymentStatus: string | null;
}

export interface OperatorAppointmentBreakdown {
  total: number;
  completed: number;
  cancelled: number;
  /** Completed / total × 100; total 0 হলে 0। */
  completionRate: number;
  byStatus: Record<string, number>;
  byMode: Record<string, number>;
  byPaymentStatus: Record<string, number>;
  byDoctor: Array<{
    doctorId: string;
    doctorName: string;
    total: number;
    completed: number;
    cancelled: number;
  }>;
}

/**
 * সম্পূর্ণ (সব page) appointment list থেকে distribution হিসাব করে।
 * শুধু server-provided field ব্যবহার করি — কোনো fee/revenue অনুমান নয়।
 */
export function computeOperatorAppointmentBreakdown(
  appointments: OperatorAppointmentLike[],
): OperatorAppointmentBreakdown {
  const byStatus: Record<string, number> = {};
  const byMode: Record<string, number> = {};
  const byPaymentStatus: Record<string, number> = {};
  const doctorMap = new Map<string, OperatorAppointmentBreakdown["byDoctor"][number]>();

  for (const appointment of appointments) {
    byStatus[appointment.status] = (byStatus[appointment.status] ?? 0) + 1;
    byMode[appointment.mode] = (byMode[appointment.mode] ?? 0) + 1;
    const paymentKey = appointment.paymentStatus ?? "no_record";
    byPaymentStatus[paymentKey] = (byPaymentStatus[paymentKey] ?? 0) + 1;

    const existing = doctorMap.get(appointment.doctorId);
    const entry =
      existing ??
      {
        doctorId: appointment.doctorId,
        doctorName: appointment.doctorName,
        total: 0,
        completed: 0,
        cancelled: 0,
      };
    entry.total += 1;
    if (appointment.status === "completed") entry.completed += 1;
    if (appointment.status === "cancelled") entry.cancelled += 1;
    doctorMap.set(appointment.doctorId, entry);
  }

  const total = appointments.length;
  const completed = byStatus.completed ?? 0;
  const cancelled = byStatus.cancelled ?? 0;

  return {
    total,
    completed,
    cancelled,
    completionRate: total === 0 ? 0 : Math.round((completed / total) * 1000) / 10,
    byStatus,
    byMode,
    byPaymentStatus,
    byDoctor: Array.from(doctorMap.values()).sort((a, b) => b.total - a.total),
  };
}

/**
 * Paginated endpoint থেকে সব page টেনে আনে (limit ≤ 50)।
 * maxPages ছাড়ালে truncated=true — তখন UI-তে স্পষ্টভাবে জানাই, ভুয়া "complete" দাবি নয়।
 */
export async function collectAllPages<T>(
  fetchPage: (page: number) => Promise<{ data: T[]; total: number; limit: number }>,
  maxPages = 20,
): Promise<{ items: T[]; truncated: boolean }> {
  const items: T[] = [];
  let page = 1;
  let truncated = false;

  while (page <= maxPages) {
    const response = await fetchPage(page);
    items.push(...response.data);
    const limit = response.limit > 0 ? response.limit : response.data.length;
    if (response.data.length === 0 || limit === 0) break;
    if (items.length >= response.total) break;
    if (page === maxPages) {
      truncated = true;
      break;
    }
    page += 1;
  }

  return { items, truncated };
}

/** Monthly analytics row → CSV line (server aggregate, fee/revenue অনুমান নয়)। */
export function buildOperatorAnalyticsCsv(
  rows: Array<{
    month: string;
    total: number;
    pending: number;
    confirmed: number;
    inProgress: number;
    completed: number;
    cancelled: number;
  }>,
): string {
  const header = [
    "Month",
    "Total",
    "Pending",
    "Confirmed",
    "InProgress",
    "Completed",
    "Cancelled",
  ];
  const lines = [
    header.join(","),
    ...rows.map((row) =>
      [
        row.month,
        row.total,
        row.pending,
        row.confirmed,
        row.inProgress,
        row.completed,
        row.cancelled,
      ].join(","),
    ),
  ];
  return lines.join("\n");
}
