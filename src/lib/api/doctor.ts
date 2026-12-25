import { API_BASE_URL, ApiError, api } from "@/lib/api/client";
import { getAccessToken } from "@/lib/auth/token";
import type { ApiPaginated, ApiSuccess, Appointment } from "@/lib/api/types";
import type { PatientMedicalProfile } from "@/lib/api/users";

/** Slot state — backend শুধু available slot edit/delete করতে দেয়। */
export type DoctorSlotState = "available" | "held" | "booked";

/** GET /api/slots/me — schedule document-এর ভেতরের slot। */
export interface DoctorSlot {
  slotId: string;
  start: string;
  end: string;
  startAt: string;
  endAt: string;
  fee: number;
  mode: "online" | "in_person";
  state: DoctorSlotState;
  holdOwner: string | null;
  facilityId: string | null;
  expiresAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/** GET /api/slots/me — এক দিনের schedule (slots array সহ)। */
export interface DoctorSchedule {
  id: string;
  doctorId: string;
  doctorName?: string;
  clinic?: string;
  localDate: string;
  slots: DoctorSlot[];
}

/** GET /api/analytics/operator — verified doctor-এর নিজের analytics। */
export interface DoctorAnalytics {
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
  averageRating: number | null;
  reviewCount: number;
}

/** GET /api/doctors/me/application — নিজের doctor application/verification record। */
export interface DoctorApplication {
  id: string;
  userId: string;
  reviewedBy: string | null;
  name?: string;
  specialty?: string;
  clinic?: string;
  city?: string;
  qualifications?: string;
  registrationNumber?: string;
  credentialDocument?: { label: string; reference: string };
  consultationFee?: number;
  avatarUrl?: string | null;
  bio?: string | null;
  experienceYears?: number;
  languages?: string[];
  conditionsTreated?: string[];
  verificationStatus?: "pending" | "approved" | "rejected";
  verifiedBadge?: boolean;
  rejectionReason?: string | null;
  reviewedAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

/** PATCH /api/doctors/me/profile — backend doctorProfileUpdateSchema (approved doctors only)। */
export interface DoctorProfilePatch {
  clinic?: string;
  city?: string;
  qualifications?: string;
  consultationFee?: number;
  bio?: string;
  experienceYears?: number;
  languages?: string[];
  conditionsTreated?: string[];
  avatarUrl?: string;
}

/** GET /api/consultations/patients/:patientId/history item। */
export interface DoctorPatientHistoryItem {
  consultationId: string;
  appointmentId: string;
  date: string;
  doctorName: string;
  clinic: string;
  mode: "online" | "in_person";
  symptoms: string[];
  notes: string;
  diagnosis?: string | null;
  clinicalAdvice?: string | null;
  followUpDate?: string | null;
  prescriptions: Array<{
    name: string;
    strength?: string;
    dosage?: string;
    frequency?: string;
    duration?: string;
    route?: string;
    instructions?: string;
  }>;
  prescriptionStatus?: "draft" | "finalized";
}

export interface DoctorPatientHistoryResponse {
  success: true;
  medicalProfile: PatientMedicalProfile | null;
  data: DoctorPatientHistoryItem[];
  total: number;
  page: number;
  limit: number;
}

/** PUT /api/consultations/appointments/:id body — backend consultationInputSchema। */
export interface ConsultationInput {
  symptoms: string[];
  notes: string;
  privateNotes?: string;
  diagnosis?: string;
  clinicalAdvice?: string;
  followUpDate?: string;
  prescriptions: Array<{
    name: string;
    strength?: string;
    dosage?: string;
    frequency?: string;
    duration?: string;
    route?: string;
    instructions?: string;
  }>;
}

/** POST /api/consultations/appointments/:id/amendments body। */
export interface ConsultationAmendmentInput extends ConsultationInput {
  reason: string;
}

/** POST /api/consultations/appointments/:id/meeting/start response। */
export interface DoctorMeetingAccess {
  roomUrl: string;
  token: string;
  expiresAt: string;
}

/** GET /api/doctors/:id/reviews — public review item (patient identity নেই)। */
export interface DoctorReview {
  id: string;
  rating: number;
  feedback: string;
  createdAt: string;
}

export interface CreateSlotInput {
  localDate: string;
  start: string;
  end: string;
  fee?: number;
  mode: "online" | "in_person";
}

export interface UpdateSlotInput {
  localDate?: string;
  start?: string;
  end?: string;
  fee?: number;
  mode?: "online" | "in_person";
}

/** সাপ্তাহিক recurring availability-এর একটি session window। */
export interface RecurringSessionInput {
  start: string;
  end: string;
  slotDurationMinutes: number;
  bufferMinutes: number;
  mode: "online" | "in_person";
  facilityId?: string | null;
  fee?: number | null;
}

export interface RecurringAvailability {
  id: string;
  doctorId: string;
  doctorName: string;
  clinic: string;
  weekday: number;
  sessions: Array<RecurringSessionInput & { sessionId: string; facilityId: string | null; fee: number | null }>;
  effectiveFrom: string;
  effectiveTo: string | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface RecurringAvailabilityInput {
  weekday: number;
  sessions: RecurringSessionInput[];
  effectiveFrom: string;
  effectiveTo?: string | null;
  active?: boolean;
}

export interface GenerationDaySummary {
  localDate: string;
  toCreate: number;
  skippedExisting: number;
  skippedException: number;
  skippedPast: number;
}

export interface GenerationPreview {
  from: string;
  to: string;
  totalToCreate: number;
  totalSkippedExisting: number;
  totalSkippedException: number;
  totalSkippedPast: number;
  days: GenerationDaySummary[];
}

export interface GenerationApplyResult {
  created: number;
  skippedExisting: number;
  skippedException: number;
  skippedPast: number;
  days: GenerationDaySummary[];
}

export type ScheduleExceptionType = "full_day" | "partial_day" | "custom_hours";

export interface ScheduleException {
  id: string;
  doctorId: string;
  localDate: string;
  type: ScheduleExceptionType;
  start: string | null;
  end: string | null;
  reason: string;
  createdAt: string;
  updatedAt: string;
}

export interface ScheduleExceptionInput {
  localDate: string;
  type: ScheduleExceptionType;
  start?: string | null;
  end?: string | null;
  reason: string;
}

/** GET /api/scheduling/facilities — doctor-এর authorized active facility। */
export interface SchedulingFacility {
  id: string;
  name: string;
  city: string;
  address: string;
}

export const doctorApi = {
  /** GET /api/appointments/doctor/queue — assigned doctor-এর appointments (startAt asc)। */
  queue: (query: { page?: number; limit?: number; status?: string } = {}) =>
    api.get<ApiPaginated<Appointment>>("/api/appointments/doctor/queue", { query: { ...query } }),

  /** PATCH /api/appointments/:id/status — শুধু Confirmed → In-Progress → Completed। */
  updateAppointmentStatus: (
    id: string,
    body: { status: "in_progress" | "completed"; attendance?: "present" | "absent" },
  ) =>
    api.patch<{ success: true; status: string; attendance?: string }>(
      `/api/appointments/${encodeURIComponent(id)}/status`,
      body,
    ),

  /** GET /api/slots/me — নিজের schedule ও slot (date বা range)। */
  slots: (query: { localDate?: string; from?: string; to?: string } = {}) =>
    api.get<ApiSuccess<DoctorSchedule[]>>("/api/slots/me", { query: { ...query } }),

  createSlot: (body: CreateSlotInput) =>
    api.post<ApiSuccess<DoctorSlot & { doctorId: string; localDate: string }>>("/api/slots", body),

  updateSlot: (slotId: string, body: UpdateSlotInput) =>
    api.patch<ApiSuccess<DoctorSlot>>(`/api/slots/${encodeURIComponent(slotId)}`, body),

  deleteSlot: (slotId: string) =>
    api.delete<{ success: true; slotId: string }>(`/api/slots/${encodeURIComponent(slotId)}`),

  /** GET /api/scheduling/facilities — doctor-এর authorized active facility তালিকা। */
  schedulingFacilities: () =>
    api.get<ApiSuccess<SchedulingFacility[]>>("/api/scheduling/facilities"),

  /** GET /api/scheduling/recurring — নিজের সাপ্তাহিক recurring availability rules। */
  recurringAvailability: () =>
    api.get<ApiSuccess<RecurringAvailability[]>>("/api/scheduling/recurring"),

  /** POST /api/scheduling/recurring — একই weekday থাকলে update, নাহলে create। */
  saveRecurringAvailability: (body: RecurringAvailabilityInput) =>
    api.post<ApiSuccess<RecurringAvailability>>("/api/scheduling/recurring", body),

  /** PATCH /api/scheduling/recurring/:id — নির্দিষ্ট rule edit। */
  updateRecurringAvailability: (id: string, body: RecurringAvailabilityInput) =>
    api.patch<ApiSuccess<RecurringAvailability>>(
      `/api/scheduling/recurring/${encodeURIComponent(id)}`,
      body,
    ),

  /** DELETE /api/scheduling/recurring/:id — rule নিষ্ক্রিয় (soft deactivate)। */
  deactivateRecurringAvailability: (id: string) =>
    api.delete<{ success: true; id: string }>(
      `/api/scheduling/recurring/${encodeURIComponent(id)}`,
    ),

  /** POST /api/scheduling/generate/preview — কোনো write ছাড়াই slot generation preview। */
  previewSlotGeneration: (body: { from: string; to: string }) =>
    api.post<ApiSuccess<GenerationPreview>>("/api/scheduling/generate/preview", body),

  /** POST /api/scheduling/generate — idempotent slot generation। */
  generateSlots: (body: { from: string; to: string }) =>
    api.post<ApiSuccess<GenerationApplyResult>>("/api/scheduling/generate", body),

  /** GET /api/scheduling/exceptions — ছুটি/অনুপলব্ধতার তালিকা। */
  scheduleExceptions: (query: { from?: string; to?: string } = {}) =>
    api.get<ApiSuccess<ScheduleException[]>>("/api/scheduling/exceptions", {
      query: { ...query },
    }),

  /** POST /api/scheduling/exceptions — নতুন exception; booked/held conflict হলে 409। */
  createScheduleException: (body: ScheduleExceptionInput) =>
    api.post<ApiSuccess<ScheduleException>>("/api/scheduling/exceptions", body),

  /** PATCH /api/scheduling/exceptions/:id — exception edit। */
  updateScheduleException: (id: string, body: ScheduleExceptionInput) =>
    api.patch<ApiSuccess<ScheduleException>>(
      `/api/scheduling/exceptions/${encodeURIComponent(id)}`,
      body,
    ),

  /** DELETE /api/scheduling/exceptions/:id — exception মুছে ফেলা। */
  deleteScheduleException: (id: string) =>
    api.delete<{ success: true; id: string }>(
      `/api/scheduling/exceptions/${encodeURIComponent(id)}`,
    ),

  /** GET /api/analytics/operator — verified doctor profile না থাকলে 403। */
  analytics: () => api.get<ApiSuccess<DoctorAnalytics>>("/api/analytics/operator"),

  /** GET /api/doctors/me/application — record না থাকলে 404। */
  application: () => api.get<ApiSuccess<DoctorApplication>>("/api/doctors/me/application"),

  /** GET /api/doctors/:id/reviews — public review list (rating, feedback, createdAt)। */
  reviews: (doctorId: string, query: { page?: number; limit?: number } = {}) =>
    api.get<ApiPaginated<DoctorReview>>(`/api/doctors/${encodeURIComponent(doctorId)}/reviews`, {
      auth: false,
      query: { ...query },
    }),

  /** PATCH /api/doctors/me/profile — শুধু approved doctor; verification field বদলানো যায় না। */
  updateProfile: (body: DoctorProfilePatch) =>
    api.patch<ApiSuccess<DoctorApplication>>("/api/doctors/me/profile", body),

  /** GET /api/consultations/appointments/:id — in_progress/completed ছাড়া 409। */
  consultation: (appointmentId: string) =>
    api.get<ApiSuccess<{ id: string; appointmentId: string } & ConsultationInput & {
      prescriptionStatus?: "draft" | "finalized";
      finalizedAt?: string | null;
      createdAt: string;
      updatedAt: string;
    }>>(`/api/consultations/appointments/${encodeURIComponent(appointmentId)}`),

  /** PUT /api/consultations/appointments/:id — শুধু in_progress ও draft অবস্থায়। */
  saveConsultation: (appointmentId: string, body: ConsultationInput) =>
    api.put<ApiSuccess<{ id: string; appointmentId: string } & ConsultationInput & {
      prescriptionStatus?: "draft" | "finalized";
      createdAt: string;
      updatedAt: string;
    }>>(`/api/consultations/appointments/${encodeURIComponent(appointmentId)}`, body),

  /** POST /api/consultations/appointments/:id/finalize — draft prescription finalize। */
  finalizeConsultation: (appointmentId: string) =>
    api.post<ApiSuccess<{ id: string; prescriptionStatus: "finalized"; finalizedAt: string }>>(
      `/api/consultations/appointments/${encodeURIComponent(appointmentId)}/finalize`,
    ),

  /** POST /api/consultations/appointments/:id/amendments — finalized সংশোধন (history সহ)। */
  amendConsultation: (appointmentId: string, body: ConsultationAmendmentInput) =>
    api.post<ApiSuccess<{ id: string; prescriptionStatus: "finalized" }>>(
      `/api/consultations/appointments/${encodeURIComponent(appointmentId)}/amendments`,
      body,
    ),

  /** POST /api/consultations/appointments/:id/meeting/start — server-issued room/token। */
  startMeeting: (appointmentId: string) =>
    api.post<ApiSuccess<DoctorMeetingAccess>>(
      `/api/consultations/appointments/${encodeURIComponent(appointmentId)}/meeting/start`,
    ),

  /** GET /api/consultations/patients/:patientId/history — active assigned appointment লাগে। */
  patientHistory: (
    patientId: string,
    appointmentId: string,
    query: { page?: number; limit?: number } = {},
  ) =>
    api.get<DoctorPatientHistoryResponse>(
      `/api/consultations/patients/${encodeURIComponent(patientId)}/history`,
      { query: { appointmentId, ...query } },
    ),

  /** Clinical note (text/plain) — Bearer JWT দরকার, তাই fetch করে Blob। */
  downloadNotes: async (appointmentId: string): Promise<Blob> => {
    const send = async (retryOn401: boolean): Promise<Blob> => {
      const headers = new Headers();
      const token = await getAccessToken();
      if (token) headers.set("Authorization", `Bearer ${token}`);
      const response = await fetch(
        `${API_BASE_URL}/api/consultations/appointments/${encodeURIComponent(appointmentId)}/notes`,
        { method: "GET", headers, credentials: "include" },
      );
      if (response.status === 401 && retryOn401) return send(false);
      if (!response.ok) {
        let message = "";
        try {
          const body = (await response.json()) as { message?: unknown };
          if (typeof body.message === "string") message = body.message;
        } catch {
          // text/plain error body parse না হলে generic message।
        }
        throw new ApiError(response.status, message);
      }
      return response.blob();
    };
    return send(true);
  },
};
