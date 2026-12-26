import { api } from "@/lib/api/client";
import type { ApiPaginated, ApiSuccess } from "@/lib/api/types";

export type DiagnosticCategory =
  | "hematology"
  | "biochemistry"
  | "immunology"
  | "microbiology"
  | "radiology"
  | "cardiology_diagnostics"
  | "hormone_testing"
  | "health_screening_package";

export type DiagnosticBookingStatus =
  | "requested"
  | "confirmed"
  | "collection_scheduled"
  | "sample_collected"
  | "processing"
  | "report_ready"
  | "cancelled"
  | "collection_failed";

export interface DiagnosticCategoryOption {
  key: DiagnosticCategory;
  label: string;
}

export interface DiagnosticService {
  id: string;
  facilityId: string;
  name: string;
  category: DiagnosticCategory;
  categoryLabel: string;
  description: string | null;
  price: number;
  preparationInstructions: string | null;
  turnaroundHours: number | null;
  homeCollectionAvailable: boolean;
  homeCollectionCharge: number | null;
  isActive: boolean;
  facilityName?: string;
  facilityAddress?: string;
  facilityCity?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DiagnosticBooking {
  id: string;
  reference: string;
  serviceId: string;
  facilityId: string;
  patientId: string;
  serviceName: string;
  category: DiagnosticCategory;
  facilityName: string;
  facilityAddress: string;
  facilityCity: string;
  price: number;
  collectionMode: "facility_visit" | "home_collection";
  collectionCharge: number;
  collectionAddress: string | null;
  localDate: string;
  start: string;
  notes: string | null;
  status: DiagnosticBookingStatus;
  reportDocumentId: string | null;
  cancelledAt: string | null;
  cancellationReason: string | null;
  statusHistory: Array<{ status: DiagnosticBookingStatus; at: string; note?: string }>;
  createdAt: string;
  updatedAt: string;
  total?: number;
}

export interface DiagnosticServiceQuery {
  page?: number;
  limit?: number;
  category?: DiagnosticCategory;
  facilityId?: string;
  search?: string;
  homeCollection?: "true" | "false";
  sort?: "price_asc" | "price_desc" | "name_asc" | "newest";
}

export const diagnosticsApi = {
  categories: () =>
    api.get<ApiSuccess<DiagnosticCategoryOption[]>>("/api/diagnostics/categories", { auth: false }),
  services: (query: DiagnosticServiceQuery = {}) =>
    api.get<ApiPaginated<DiagnosticService>>("/api/diagnostics/services", {
      auth: false,
      query: { ...query },
    }),
  service: (id: string) =>
    api.get<ApiSuccess<DiagnosticService>>(
      `/api/diagnostics/services/${encodeURIComponent(id)}`,
      { auth: false },
    ),
  createBooking: (body: {
    serviceId: string;
    localDate: string;
    start: string;
    collectionMode: "facility_visit" | "home_collection";
    collectionAddress?: string;
    notes?: string;
  }) => api.post<ApiSuccess<DiagnosticBooking>>("/api/diagnostics/bookings", body),
  myBookings: () => api.get<ApiSuccess<DiagnosticBooking[]>>("/api/diagnostics/bookings/me"),
  cancelBooking: (id: string, body: { reason?: string } = {}) =>
    api.patch<ApiSuccess<DiagnosticBooking>>(
      `/api/diagnostics/bookings/${encodeURIComponent(id)}/cancel`,
      body,
    ),
  // Operator
  facilityServices: (facilityId: string) =>
    api.get<ApiSuccess<DiagnosticService[]>>(
      `/api/diagnostics/operator/facilities/${encodeURIComponent(facilityId)}/services`,
    ),
  createService: (
    facilityId: string,
    body: {
      name: string;
      category: DiagnosticCategory;
      description?: string;
      price: number;
      preparationInstructions?: string;
      turnaroundHours?: number;
      homeCollectionAvailable: boolean;
      homeCollectionCharge?: number;
      isActive: boolean;
    },
  ) =>
    api.post<ApiSuccess<DiagnosticService>>(
      `/api/diagnostics/operator/facilities/${encodeURIComponent(facilityId)}/services`,
      body,
    ),
  updateService: (
    facilityId: string,
    serviceId: string,
    body: Record<string, unknown>,
  ) =>
    api.patch<ApiSuccess<DiagnosticService>>(
      `/api/diagnostics/operator/facilities/${encodeURIComponent(facilityId)}/services/${encodeURIComponent(serviceId)}`,
      body,
    ),
  facilityBookings: (facilityId: string) =>
    api.get<ApiSuccess<DiagnosticBooking[]>>(
      `/api/diagnostics/operator/facilities/${encodeURIComponent(facilityId)}/bookings`,
    ),
  updateBookingStatus: (
    facilityId: string,
    bookingId: string,
    body: { status: DiagnosticBookingStatus; note?: string },
  ) =>
    api.patch<ApiSuccess<DiagnosticBooking>>(
      `/api/diagnostics/operator/facilities/${encodeURIComponent(facilityId)}/bookings/${encodeURIComponent(bookingId)}/status`,
      body,
    ),
};
