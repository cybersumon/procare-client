import { API_BASE_URL, ApiError, api } from "@/lib/api/client";
import { getAccessToken } from "@/lib/auth/token";
import type { ApiPaginated, ApiSuccess, Appointment } from "@/lib/api/types";

export interface CreateAppointmentInput {
  doctorId: string;
  slotId: string;
  reason: string;
  facilityId?: string;
  /** Follow-up booking — মূল completed appointment-এর ID (ঐচ্ছিক)। */
  followUpOf?: string;
}

/** Backend payment status values (procare-server/src/routes/payment.routes.ts)। */
export type PaymentStatus =
  | "initiated"
  | "paid"
  | "failed"
  | "cancelled"
  | "expired"
  | "review";

/** GET /api/payments/status/:tranId response data। */
export interface PaymentStatusData {
  tranId: string;
  bookingReference: string;
  amount: number;
  currency: string;
  paymentStatus: PaymentStatus;
  reconciliationRequired: boolean;
  appointmentId: string;
  appointmentStatus: Appointment["status"] | null;
  validatedAt: string | null;
}

/** GET /api/payments/me item shape। */
export interface PaymentRecord {
  id: string;
  appointmentId: string;
  patientId: string;
  doctorId: string;
  bookingReference: string;
  facilityId: string | null;
  slotId: string;
  tranId: string;
  valId: string | null;
  gatewayUrl: string | null;
  amount: number;
  currency: string;
  paymentStatus: PaymentStatus;
  gatewayStatus: string | null;
  reconciliationRequired: boolean;
  reconciliationNote: string | null;
  validatedAt: string | null;
  createdAt: string;
  updatedAt: string;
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
  reschedule: (id: string, slotId: string) =>
    api.patch<ApiSuccess<Appointment>>(`/api/appointments/${id}/reschedule`, { slotId }),
};

export const paymentsApi = {
  init: (appointmentId: string) =>
    api.post<ApiSuccess<{ tranId: string; amount: number; currency: string; gatewayUrl: string }>>(
      "/api/payments/init",
      { appointmentId },
    ),
  status: (tranId: string) =>
    api.get<ApiSuccess<PaymentStatusData>>(`/api/payments/status/${encodeURIComponent(tranId)}`),
  me: (query: { page?: number; limit?: number } = {}) =>
    api.get<ApiPaginated<PaymentRecord>>("/api/payments/me", { query: { ...query } }),
  /**
   * Verified paid transaction-এর PDF receipt নামায়। Backend Bearer JWT চায়,
   * তাই সাধারণ <a href> নয় — token সহ fetch করে Blob রিটার্ন করি।
   */
  downloadReceipt: async (appointmentId: string): Promise<Blob> => {
    const send = async (retryOn401: boolean): Promise<Blob> => {
      const headers = new Headers();
      const token = await getAccessToken();
      if (token) headers.set("Authorization", `Bearer ${token}`);

      const response = await fetch(
        `${API_BASE_URL}/api/payments/appointments/${encodeURIComponent(appointmentId)}/receipt`,
        { method: "GET", headers, credentials: "include" },
      );

      if (response.status === 401 && retryOn401) {
        return send(false);
      }

      if (!response.ok) {
        let message = "";
        try {
          const body = (await response.json()) as { message?: unknown };
          if (typeof body.message === "string") message = body.message;
        } catch {
          // PDF নয় এমন error body parse না হলে generic message ব্যবহার করি।
        }
        throw new ApiError(response.status, message);
      }

      return response.blob();
    };

    return send(true);
  },
};
