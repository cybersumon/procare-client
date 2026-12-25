import { api } from "@/lib/api/client";
import type { ApiPaginated, ApiSuccess, PublicDoctor } from "@/lib/api/types";

/** GET /api/consultations/history item — completed consultation with appointment context। */
export interface ConsultationHistoryItem {
  consultationId: string;
  appointmentId: string;
  date: string;
  doctorName: string;
  clinic: string;
  mode: "online" | "in_person";
  symptoms: string[];
  notes: string;
  prescriptions: Array<{ name: string; instructions: string }>;
}

/** GET /api/consultations/appointments/:appointmentId — consultation record। */
export interface ConsultationRecord {
  id: string;
  appointmentId: string;
  symptoms: string[];
  notes: string;
  prescriptions: Array<{ name: string; instructions: string }>;
  createdAt: string;
  updatedAt: string;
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

export const consultationsApi = {
  history: (query: { page?: number; limit?: number } = {}) =>
    api.get<ApiPaginated<ConsultationHistoryItem>>("/api/consultations/history", {
      query: { ...query },
    }),
  get: (appointmentId: string) =>
    api.get<ApiSuccess<ConsultationRecord>>(
      `/api/consultations/appointments/${encodeURIComponent(appointmentId)}`,
    ),
  joinMeeting: (appointmentId: string) =>
    api.post<ApiSuccess<MeetingAccess>>(
      `/api/consultations/appointments/${encodeURIComponent(appointmentId)}/meeting/join`,
    ),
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
};
