import { api } from "@/lib/api/client";
import type { ApiPaginated, ApiSuccess, Facility, PublicDoctor, PublicSlot } from "@/lib/api/types";

/** GET /api/facilities/:id — operator-visible facility profile (departments + doctors সহ)। */
export interface OperatorFacilityProfile extends Facility {
  departments: Array<{ id: string; specialty: string }>;
  doctors: PublicDoctor[];
}

/** GET /api/facilities/:id/slots — affiliated doctor-দের available slot (doctorId সহ)। */
export type OperatorFacilitySlot = PublicSlot & { doctorId: string; doctorName: string };

/** GET /api/operator/facilities/:facilityId/appointments item — operational fields only। */
export interface OperatorAppointment {
  id: string;
  bookingReference: string;
  patientId: string;
  doctorId: string;
  doctorUserId: string;
  slotId: string;
  facilityId: string | null;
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
  attendance: string | null;
  reason: string | null;
  holdExpiresAt: string | null;
  cancelledAt: string | null;
  cancellationReason: string | null;
  rescheduleCount: number;
  paymentStatus: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface OperatorAppointmentQuery {
  page?: number;
  limit?: number;
  status?: string;
  localDate?: string;
  from?: string;
  to?: string;
  search?: string;
}

/**
 * Operator-এর facility-scoped read-only endpoint।
 * সব call backend-এ active operator membership যাচাই করে (403 otherwise)।
 */
export const operatorApi = {
  /** GET /api/facilities/:id — departments ও affiliated doctors সহ facility profile। */
  facilityProfile: (facilityId: string) =>
    api.get<ApiSuccess<OperatorFacilityProfile>>(
      `/api/facilities/${encodeURIComponent(facilityId)}`,
    ),

  /** GET /api/facilities/:id/doctors — affiliated eligible doctor list। */
  facilityDoctors: (facilityId: string) =>
    api.get<ApiSuccess<PublicDoctor[]>>(
      `/api/facilities/${encodeURIComponent(facilityId)}/doctors`,
    ),

  /** GET /api/facilities/:id/slots — affiliated doctor-দের available slot। */
  facilitySlots: (
    facilityId: string,
    query: { localDate?: string; from?: string; to?: string } = {},
  ) =>
    api.get<ApiSuccess<OperatorFacilitySlot[]>>(
      `/api/facilities/${encodeURIComponent(facilityId)}/slots`,
      { query: { ...query } },
    ),

  /** GET /api/operator/facilities/:facilityId/appointments — facility-scoped list। */
  appointments: (facilityId: string, query: OperatorAppointmentQuery = {}) =>
    api.get<ApiPaginated<OperatorAppointment>>(
      `/api/operator/facilities/${encodeURIComponent(facilityId)}/appointments`,
      { query: { ...query } },
    ),

  /** GET /api/operator/facilities/:facilityId/appointments/:appointmentId — detail। */
  appointment: (facilityId: string, appointmentId: string) =>
    api.get<ApiSuccess<OperatorAppointment>>(
      `/api/operator/facilities/${encodeURIComponent(facilityId)}/appointments/${encodeURIComponent(appointmentId)}`,
    ),
};
