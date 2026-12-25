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
