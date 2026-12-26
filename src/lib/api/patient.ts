import { API_BASE_URL, ApiError, api } from "@/lib/api/client";
import { getAccessToken } from "@/lib/auth/token";
import type { ApiPaginated, ApiSuccess, PublicDoctor } from "@/lib/api/types";

/** Structured prescription item — পুরোনো record-এ শুধু name/instructions থাকতে পারে। */
export interface PrescriptionItem {
  name: string;
  strength?: string;
  dosage?: string;
  frequency?: string;
  duration?: string;
  route?: string;
  instructions?: string;
}

/** GET /api/consultations/history item — completed consultation with appointment context। */
export interface ConsultationHistoryItem {
  consultationId: string;
  appointmentId: string;
  date: string;
  /** Follow-up booking-এর জন্য মূল doctor-এর profile ID। */
  doctorId?: string;
  doctorName: string;
  clinic: string;
  mode: "online" | "in_person";
  symptoms: string[];
  notes: string;
  diagnosis?: string | null;
  clinicalAdvice?: string | null;
  followUpDate?: string | null;
  prescriptions: PrescriptionItem[];
  prescriptionStatus?: "draft" | "finalized";
  finalizedAt?: string | null;
}

/** GET /api/consultations/appointments/:appointmentId — consultation record। */
export interface ConsultationRecord {
  id: string;
  appointmentId: string;
  symptoms: string[];
  notes: string;
  diagnosis?: string | null;
  clinicalAdvice?: string | null;
  followUpDate?: string | null;
  prescriptions: PrescriptionItem[];
  prescriptionStatus?: "draft" | "finalized";
  finalizedAt?: string | null;
  amendments?: Array<{
    id: string;
    reason: string;
    amendedAt: string;
    previous: {
      diagnosis: string | null;
      clinicalAdvice: string | null;
      followUpDate: string | null;
      prescriptions: PrescriptionItem[];
    };
  }>;
  createdAt: string;
  updatedAt: string;
}

/** GET /api/consultations/appointments/:id/prescription — print-ready data। */
export interface PrescriptionPrintData {
  reference: string;
  appointmentId: string;
  bookingReference: string | null;
  consultationDate: string | null;
  mode: string | null;
  facility: string | null;
  patientName: string;
  doctor: {
    name: string;
    specialty: string | null;
    qualifications: string | null;
    registrationNumber: string | null;
    clinic: string | null;
    city: string | null;
  };
  diagnosis: string | null;
  clinicalAdvice: string | null;
  followUpDate: string | null;
  prescriptions: PrescriptionItem[];
  finalizedAt: string | null;
  prescriptionStatus: "draft" | "finalized";
}

/** GET /api/notifications item। */
export interface PatientNotification {
  id: string;
  recipientId: string;
  type: string;
  title: string;
  message: string;
  resourceType: string;
  resourceId: string;
  eventKey: string;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
}

/** POST /api/consultations/appointments/:id/meeting/join response। */
export interface MeetingAccess {
  roomUrl: string;
  token: string;
  expiresAt: string;
}

/** Waiting room readiness — room URL/token কখনো এখানে আসে না। */
export interface MeetingStatus {
  appointmentId: string;
  mode: "online" | "in_person";
  appointmentStatus: string;
  readiness: "not_started" | "preparing" | "ready" | "closed";
  canJoin: boolean;
  canStart: boolean;
}

export const consultationsApi = {
  history: (query: { page?: number; limit?: number } = {}) =>
    api.get<ApiPaginated<ConsultationHistoryItem>>("/api/consultations/history", {
      query: { ...query },
    }),
  get: (appointmentId: string) =>
    api.get<ApiSuccess<ConsultationRecord>>(
      `/api/consultations/appointments/${encodeURIComponent(appointmentId)}`,
    ),
  prescription: (appointmentId: string) =>
    api.get<ApiSuccess<PrescriptionPrintData>>(
      `/api/consultations/appointments/${encodeURIComponent(appointmentId)}/prescription`,
    ),
  joinMeeting: (appointmentId: string) =>
    api.post<ApiSuccess<MeetingAccess>>(
      `/api/consultations/appointments/${encodeURIComponent(appointmentId)}/meeting/join`,
    ),
  /** Waiting room readiness — room URL/token ছাড়া শুধু অবস্থা। */
  meetingStatus: (appointmentId: string) =>
    api.get<ApiSuccess<MeetingStatus>>(
      `/api/consultations/appointments/${encodeURIComponent(appointmentId)}/meeting/status`,
    ),
  /** Clinical note (text/plain) ডাউনলোড — Bearer JWT দরকার, তাই fetch করে Blob। */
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

export const notificationsApi = {
  list: (query: { page?: number; limit?: number; readStatus?: "all" | "read" | "unread" } = {}) =>
    api.get<ApiPaginated<PatientNotification>>("/api/notifications", { query: { ...query } }),
  unreadCount: () => api.get<{ success: true; count: number }>("/api/notifications/unread-count"),
  markRead: (id: string) =>
    api.patch<ApiSuccess<PatientNotification>>(`/api/notifications/${encodeURIComponent(id)}/read`),
  markAllRead: () =>
    api.patch<{ success: true; modifiedCount: number }>("/api/notifications/read-all"),
};

export const wishlistApi = {
  list: (query: { page?: number; limit?: number } = {}) =>
    api.get<ApiPaginated<PublicDoctor & { favoritedAt: string }>>("/api/wishlist", {
      query: { ...query },
    }),
  status: (doctorId: string) =>
    api.get<{ success: true; isFavorite: boolean }>(
      `/api/wishlist/${encodeURIComponent(doctorId)}/status`,
    ),
  add: (doctorId: string) =>
    api.post<{ success: true; isFavorite: boolean }>(
      `/api/wishlist/${encodeURIComponent(doctorId)}`,
    ),
  remove: (doctorId: string) =>
    api.delete<{ success: true; isFavorite: boolean; removed: boolean }>(
      `/api/wishlist/${encodeURIComponent(doctorId)}`,
    ),
};

/** POST /api/contact/tickets — anonymous contact form submission। */
export interface SupportTicketCreateInput {
  name: string;
  email: string;
  subject: string;
  message: string;
}

/** GET /api/contact/my-tickets item — patient-facing serializer (ownership server-side)। */
export interface PatientSupportTicket {
  id: string;
  ticketReference: string;
  subject: string;
  message: string;
  status: "open" | "in_progress" | "resolved" | "closed";
  replies: Array<{
    id: string;
    authorRole: "patient" | "admin";
    authorName: string;
    message: string;
    createdAt: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

export const supportApi = {
  create: (input: SupportTicketCreateInput, idempotencyKey: string) =>
    api.post<ApiSuccess<{ ticketReference: string; status: string }>>(
      "/api/contact/tickets",
      input,
      { auth: false, headers: { "Idempotency-Key": idempotencyKey } },
    ),
  /** Authenticated patient-এর নিজের ticket তালিকা। */
  listMine: () => api.get<ApiSuccess<PatientSupportTicket[]>>("/api/contact/my-tickets"),
  getMine: (id: string) =>
    api.get<ApiSuccess<PatientSupportTicket>>(
      `/api/contact/my-tickets/${encodeURIComponent(id)}`,
    ),
  createMine: (input: { subject: string; message: string }) =>
    api.post<ApiSuccess<{ id: string; ticketReference: string; status: string }>>(
      "/api/contact/my-tickets",
      input,
    ),
  replyMine: (id: string, message: string) =>
    api.post<ApiSuccess<PatientSupportTicket>>(
      `/api/contact/my-tickets/${encodeURIComponent(id)}/replies`,
      { message },
    ),
};

/** POST /api/ai/triage — backend AI triage response (Gemini-backed, server-verified)। */
export interface AiTriageSpecialist {
  id: string;
  name: string;
  specialty: string;
  clinic: string;
  city: string;
  consultationFee: number;
  averageRating: number | null;
  reviewCount: number;
  availableSlots: Array<{
    slotId: string;
    localDate: string;
    start: string;
    end: string;
    fee: number;
    mode: "online" | "in_person";
  }>;
}

export interface AiTriageResponse {
  summary: string;
  clarificationQuestion: string | null;
  suggestedDepartment: { name: string; reason: string } | null;
  departmentReason: string;
  nextSteps: string[];
  disclaimer: string;
  privacyNotice: string;
  emergency: boolean;
  specialists: AiTriageSpecialist[];
  manualSpecialistSearch: { available: boolean; endpoint: string };
}

export const aiApi = {
  triage: (symptoms: string) =>
    api.post<ApiSuccess<AiTriageResponse>>("/api/ai/triage", {
      symptoms,
      demoDataConsent: true,
    }),
};
