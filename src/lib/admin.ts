import type { AdminUser } from "@/lib/api/admin";
import type { AdminDoctorApplication } from "@/lib/api/doctors";

/** Account status — backend-এ field না থাকলে active ধরা হয় (backend filter-ও তাই করে)। */
export function resolveAccountStatus(user: Pick<AdminUser, "accountStatus">): "active" | "suspended" {
  return user.accountStatus === "suspended" ? "suspended" : "active";
}

/** Suspended account-কে reactivate করা যায়; active account-কে suspend। */
export function nextAccountStatus(
  user: Pick<AdminUser, "accountStatus">,
): "active" | "suspended" {
  return resolveAccountStatus(user) === "suspended" ? "active" : "suspended";
}

/**
 * Admin নিজের account suspend করতে পারবে না (backend-ও 403 দেয়)।
 * UI-level guard শুধু ভুল ক্লিক কমায় — authorization server-side।
 */
export function canToggleAccountStatus(
  actorId: string | undefined,
  target: Pick<AdminUser, "id" | "role">,
): boolean {
  if (!actorId) return false;
  if (target.id === actorId) return false;
  if (target.role === "admin") return false;
  return true;
}

/** Doctor verification status → pill tone (account status থেকে আলাদা)। */
export function verificationTone(
  status: AdminDoctorApplication["verificationStatus"],
): "success" | "neutral" | "danger" | "muted" {
  if (status === "approved") return "success";
  if (status === "rejected") return "danger";
  return "muted";
}

export function verificationLabel(status: AdminDoctorApplication["verificationStatus"]): string {
  if (status === "approved") return "Verified";
  if (status === "rejected") return "Rejected";
  return "Pending";
}

/** Facility type → পাঠযোগ্য লেবেল। */
export function facilityTypeLabel(type: string): string {
  if (type === "hospital") return "Hospital";
  if (type === "diagnostic_center") return "Diagnostic Center";
  if (type === "clinic") return "Clinic";
  return type;
}

/** Change request-এর proposed field গুলো পাঠযোগ্য লেবেলে রূপান্তর। */
export function formatChangeFieldLabel(key: string): string {
  const labels: Record<string, string> = {
    name: "Facility Name",
    address: "Address",
    city: "City",
    phone: "Phone",
    email: "Email",
    website: "Website",
    description: "Description",
    logoUrl: "Logo URL",
    imageUrl: "Image URL",
  };
  return labels[key] ?? key.charAt(0).toUpperCase() + key.slice(1);
}

export interface ChangeDiffRow {
  key: string;
  label: string;
  original: string;
  proposed: string;
}

/** Change request-এর original vs proposed diff rows (শুধু server-provided মান)। */
export function buildChangeDiffRows(
  proposedChanges: Record<string, string | undefined>,
  originalValues: Record<string, string | null | undefined>,
): ChangeDiffRow[] {
  return Object.keys(proposedChanges ?? {}).map((key) => ({
    key,
    label: formatChangeFieldLabel(key),
    original: originalValues?.[key] ?? "—",
    proposed: proposedChanges[key] ?? "—",
  }));
}

/** Department-ভিত্তিক affiliated doctor count (facility profile doctors থেকে)। */
export function countDoctorsBySpecialty(
  departments: Array<{ id: string; specialty: string }>,
  doctors: Array<{ specialty: string }>,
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

/** "a, b, c" → ["a","b","c"] (department condition keywords input)। */
export function parseKeywordList(value: string): string[] {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

/** Support ticket status → পাঠযোগ্য লেবেল। */
export function supportTicketStatusLabel(status: string): string {
  if (status === "open") return "Open";
  if (status === "in_progress") return "In Progress";
  if (status === "resolved") return "Resolved";
  if (status === "closed") return "Closed";
  return status;
}

/** Support ticket status → pill tone। */
export function supportTicketTone(status: string): "success" | "neutral" | "danger" | "muted" {
  if (status === "resolved") return "success";
  if (status === "closed") return "muted";
  if (status === "in_progress") return "neutral";
  return "neutral";
}

/** Payment status → পাঠযোগ্য লেবেল (admin payment listing)। */
export function paymentStatusLabel(status: string | null | undefined): string {
  if (!status) return "No record";
  if (status === "paid") return "Verified";
  if (status === "initiated") return "Pending";
  if (status === "failed") return "Failed";
  if (status === "cancelled") return "Cancelled";
  if (status === "expired") return "Expired";
  if (status === "review") return "Needs Review";
  return status;
}

/**
 * Server-verified payment কি না — backend buildVerifiedRevenuePipeline-এর শর্তের সমতুল্য।
 * Unpaid, reconciliation-required বা val_id-হীন payment কখনো verified revenue নয়।
 */
export function isVerifiedPayment(transaction: {
  paymentStatus?: string;
  currency?: string;
  reconciliationRequired?: boolean;
  validatedAt?: string | null;
  amount?: number;
}): boolean {
  return (
    transaction.paymentStatus === "paid" &&
    transaction.currency === "BDT" &&
    transaction.reconciliationRequired !== true &&
    Boolean(transaction.validatedAt) &&
    typeof transaction.amount === "number" &&
    transaction.amount > 0
  );
}

/** Appointment status → পাঠযোগ্য লেবেল (admin listing)। */
export function adminAppointmentStatusLabel(status: string): string {
  if (status === "pending") return "Pending";
  if (status === "confirmed") return "Confirmed";
  if (status === "in_progress") return "In Progress";
  if (status === "completed") return "Completed";
  if (status === "cancelled") return "Cancelled";
  return status;
}

/** Consultation mode → পাঠযোগ্য লেবেল। */
export function consultationModeLabel(mode: string): string {
  if (mode === "online") return "Online Video";
  if (mode === "in_person") return "In-person Visit";
  return mode;
}

/** Analytics monthly rows → CSV (server aggregate, fee/revenue অনুমান নয়)। */
export function buildAdminAnalyticsCsv(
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
  return [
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
  ].join("\n");
}
