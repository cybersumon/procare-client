import { api } from "@/lib/api/client";
import type { ApiSuccess } from "@/lib/api/types";

export type InstantRequestStatus =
  | "pending"
  | "accepted"
  | "rejected"
  | "cancelled"
  | "expired"
  | "completed";

export interface InstantAvailability {
  doctorId: string;
  eligible: boolean;
  enabled: boolean;
  accepting: boolean;
  capacity: number;
  activeAccepted: number;
  fee: number;
}

export interface InstantDoctorSettings {
  eligible: boolean;
  enabled: boolean;
  accepting: boolean;
  capacity: number;
  activeAccepted: number;
}

export interface InstantRequest {
  id: string;
  reference: string;
  doctorId: string;
  doctorUserId: string;
  doctorName: string;
  clinic: string;
  fee: number;
  mode: "online";
  reason: string;
  status: InstantRequestStatus;
  expiresAt: string;
  acceptedAt?: string;
  rejectedAt?: string;
  cancelledAt?: string;
  completedAt?: string;
  decisionNote?: string;
  cancellationReason?: string;
  appointmentId?: string;
  createdAt: string;
  updatedAt: string;
  patientId?: string;
  patientName?: string;
  queuePosition?: number | null;
}

export const instantConsultationsApi = {
  availability: (doctorId: string) =>
    api.get<ApiSuccess<InstantAvailability>>(
      `/api/instant-consultations/availability/${encodeURIComponent(doctorId)}`,
    ),
  mySettings: () =>
    api.get<ApiSuccess<InstantDoctorSettings>>("/api/instant-consultations/me/settings"),
  updateSettings: (body: { enabled: boolean; capacity?: number }) =>
    api.put<ApiSuccess<InstantDoctorSettings>>("/api/instant-consultations/me/settings", body),
  create: (body: { doctorId: string; reason: string }) =>
    api.post<ApiSuccess<InstantRequest>>("/api/instant-consultations", body),
  mine: () => api.get<ApiSuccess<InstantRequest[]>>("/api/instant-consultations/me"),
  incoming: () => api.get<ApiSuccess<InstantRequest[]>>("/api/instant-consultations/doctor/incoming"),
  decide: (id: string, body: { action: "accept" | "reject"; note?: string }) =>
    api.patch<ApiSuccess<InstantRequest>>(
      `/api/instant-consultations/${encodeURIComponent(id)}/decision`,
      body,
    ),
  cancel: (id: string, body: { reason?: string } = {}) =>
    api.patch<ApiSuccess<InstantRequest>>(
      `/api/instant-consultations/${encodeURIComponent(id)}/cancel`,
      body,
    ),
};
