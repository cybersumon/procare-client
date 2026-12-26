/** Backend response envelope — procare-server সব route এই shape ব্যবহার করে। */
export interface ApiSuccess<T> {
  success: true;
  data: T;
}

export interface ApiPaginated<T> {
  success: true;
  data: T[];
  total: number;
  page: number;
  limit: number;
}

export interface ApiErrorBody {
  success: false;
  message: string;
}

export type UserRole = "user" | "doctor" | "operator" | "admin";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  accountStatus?: string;
  emailVerified?: boolean;
  image?: string | null;
}

export type FacilityType = "hospital" | "clinic" | "diagnostic_center";

export interface Facility {
  id: string;
  name: string;
  slug: string;
  type: FacilityType;
  description: string | null;
  address: string;
  city: string;
  phone: string | null;
  email: string | null;
  website: string | null;
  logoUrl: string | null;
  imageUrl: string | null;
  departmentIds: string[];
  status: "active" | "suspended";
  createdAt: string;
  updatedAt: string;
}

export interface PublicDoctor {
  id: string;
  userId: string;
  name: string;
  specialty: string;
  clinic: string;
  city: string;
  qualifications: string;
  consultationFee: number;
  avatarUrl?: string | null;
  bio?: string | null;
  experienceYears?: number;
  languages?: string[];
  conditionsTreated?: string[];
  averageRating: number | null;
  reviewCount: number;
  verifiedBadge: boolean;
  /** সবচেয়ে কাছের আসন্ন available slot (ISO) — schedule না থাকলে null। */
  nextAvailableAt?: string | null;
  /** যে mode-গুলোতে আসন্ন slot আছে — প্রকৃত schedule থেকে। */
  availableModes?: Array<"online" | "in_person">;
  createdAt: string;
  updatedAt: string;
}

export interface PublicSlot {
  slotId: string;
  localDate: string;
  start: string;
  end: string;
  startAt: string;
  endAt: string;
  fee: number;
  mode: "online" | "in_person";
  state: "available";
  facilityId: string | null;
}

export interface Appointment {
  id: string;
  bookingReference: string;
  patientId: string;
  doctorId: string;
  doctorUserId: string;
  slotId: string;
  facilityId?: string | null;
  localDate: string;
  start: string;
  end: string;
  startAt: string;
  endAt: string;
  doctorName: string;
  clinic: string;
  fee: number;
  mode: "online" | "in_person";
  status: "pending" | "confirmed" | "in_progress" | "completed" | "cancelled";
  attendance?: string;
  holdExpiresAt?: string | null;
  /** Backend appointment document-এ থাকা অতিরিক্ত field (serializeAppointment rest spread করে)। */
  reason?: string;
  rescheduleCount?: number;
  cancellationReason?: string | null;
  cancelledAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface FacilityMembership {
  id: string;
  facilityId: string;
  userId: string;
  membershipType: "operator" | "doctor";
  status: "pending" | "active" | "rejected" | "revoked";
  approvedAt: string | null;
  approvedBy: string | null;
  revokedAt: string | null;
  revokedBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface FacilityChangeRequest {
  id: string;
  facilityId: string;
  membershipId: string;
  requestedBy: string;
  status: "pending" | "approved" | "rejected";
  proposedChanges: Record<string, string | undefined>;
  originalValues: Record<string, string | null | undefined>;
  reviewedBy: string | null;
  reviewedAt: string | null;
  rejectionReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface FacilityAnalytics {
  totalAppointments: number;
  revenue: number;
  currency: string;
  paidAppointmentCount: number;
  monthly: Array<{
    month: string;
    total: number;
    pending: number;
    confirmed: number;
    inProgress: number;
    completed: number;
    cancelled: number;
  }>;
}
