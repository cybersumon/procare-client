import { api } from "@/lib/api/client";
import type { ApiSuccess, Appointment } from "@/lib/api/types";

export interface CreateAppointmentInput {
  doctorId: string;
  slotId: string;
  reason: string;
  facilityId?: string;
}

export const appointmentsApi = {
  create: (body: CreateAppointmentInput) =>
    api.post<ApiSuccess<Appointment>>("/api/appointments", body),
  mine: (query: { page?: number; limit?: number; status?: string } = {}) =>
    api.get<{ success: true; data: Appointment[]; total: number; page: number; limit: number }>(
      "/api/appointments/me",
      { query: { ...query } },
    ),
  get: (id: string) => api.get<ApiSuccess<Appointment>>(`/api/appointments/${id}`),
  cancel: (id: string, reason?: string) =>
    api.patch<ApiSuccess<Appointment>>(`/api/appointments/${id}/cancel`, { reason }),
};

export const paymentsApi = {
  init: (appointmentId: string) =>
    api.post<ApiSuccess<{ tranId: string; amount: number; currency: string; gatewayUrl: string }>>(
      "/api/payments/init",
      { appointmentId },
    ),
};
