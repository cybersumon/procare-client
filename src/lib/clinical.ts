import type { PrescriptionItem } from "@/lib/api/patient";

/** Prescription row-এর সব field খালি কিনা (UI validation helper)। */
export function isBlankPrescriptionRow(row: Partial<PrescriptionItem>): boolean {
  return Object.values(row).every((value) => !value || value.trim().length === 0);
}

/** Medicine name ছাড়া অন্য field ভরা থাকলে row invalid। */
export function hasPrescriptionNameError(row: Partial<PrescriptionItem>): boolean {
  const hasName = Boolean(row.name && row.name.trim().length > 0);
  return !hasName && !isBlankPrescriptionRow(row);
}

/** Prescription item-এর সংক্ষিপ্ত dosage line (dosage • frequency • duration • route)। */
export function formatPrescriptionDosage(item: PrescriptionItem): string {
  const parts = [item.dosage, item.frequency, item.duration, item.route]
    .map((value) => (value ?? "").trim())
    .filter(Boolean);
  return parts.length > 0 ? parts.join(" • ") : "As directed";
}

/** Medicine display name with strength। */
export function formatPrescriptionName(item: PrescriptionItem): string {
  const name = (item.name ?? "").trim();
  const strength = (item.strength ?? "").trim();
  return strength ? `${name} — ${strength}` : name;
}

/** Follow-up date consultation date-এর আগে নয় (client-side mirror of server rule)। */
export function isFollowUpDateAllowed(followUpDate: string, consultationDate: string): boolean {
  if (!followUpDate) return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(followUpDate)) return false;
  if (!consultationDate) return true;
  return followUpDate >= consultationDate;
}

/** Legacy `{ name, instructions }` record-কে structured item-এ রূপান্তর (backward compatible)। */
export function normalizePrescriptionItem(item: Partial<PrescriptionItem>): PrescriptionItem {
  return {
    name: item.name ?? "",
    ...(item.strength ? { strength: item.strength } : {}),
    ...(item.dosage ? { dosage: item.dosage } : {}),
    ...(item.frequency ? { frequency: item.frequency } : {}),
    ...(item.duration ? { duration: item.duration } : {}),
    ...(item.route ? { route: item.route } : {}),
    ...(item.instructions ? { instructions: item.instructions } : {}),
  };
}
