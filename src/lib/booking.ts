/**
 * Booking/payment UI-এর shared formatting helper।
 * Backend slot time "HH:mm" (Asia/Dhaka) ও localDate "YYYY-MM-DD" পাঠায়।
 */

/** facilityId না থাকা slot-কে doctor-এর নিজস্ব chamber হিসেবে ধরা হয়। */
export const CHAMBER_FACILITY_KEY = "__chamber__";

/** "17:30" → "05:30 PM" */
export function formatSlotTime(time: string): string {
  const match = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
  if (!match) return time;
  const hours = Number(match[1]);
  const minutes = match[2];
  const suffix = hours >= 12 ? "PM" : "AM";
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${String(hour12).padStart(2, "0")}:${minutes} ${suffix}`;
}

/**
 * "2026-12-23" → "Wed, 23 Dec 2026" (weekday+year) বা "23 Dec"।
 * UTC ব্যবহার করি যাতে browser timezone-এর কারণে তারিখ একদিন সরে না যায়।
 */
export function formatLocalDate(
  localDate: string,
  options: { weekday?: boolean; year?: boolean } = {},
): string {
  const date = new Date(`${localDate}T00:00:00.000Z`);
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

/** "2026-12-23" → "Wed" (date strip-এর weekday label)। */
export function formatLocalWeekday(localDate: string): string {
  const date = new Date(`${localDate}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "short" }).format(date);
}

/** ISO timestamp → "23 Dec 2026, 04:12 PM" (Asia/Dhaka)। */
export function formatDhakaDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Dhaka",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

/** ISO timestamp → "04:12 PM" (Asia/Dhaka)। */
export function formatDhakaTime(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Dhaka",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

/** বাকি থাকা hold সময় "mm:ss" ফরম্যাটে দেখায়। */
export function formatCountdown(remainingMs: number): string {
  const totalSeconds = Math.max(0, Math.floor(remainingMs / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

/** Payment status-এর ব্যবহারকারী-বান্ধব লেবেল। */
export function getPaymentStatusLabel(status: string | null | undefined): string {
  switch (status) {
    case "paid":
      return "Paid • Server-Verified";
    case "initiated":
      return "Verification Pending";
    case "failed":
      return "Payment Failed";
    case "cancelled":
      return "Payment Cancelled";
    case "expired":
      return "Payment Expired";
    case "review":
      return "Under Review";
    default:
      return "Unknown";
  }
}

/** Appointment status-এর লেবেল। */
export function getAppointmentStatusLabel(status: string | null | undefined): string {
  switch (status) {
    case "pending":
      return "Pending Confirmation";
    case "confirmed":
      return "Confirmed";
    case "in_progress":
      return "In Progress";
    case "completed":
      return "Completed";
    case "cancelled":
      return "Cancelled";
    default:
      return "Unknown";
  }
}
