import { api } from "@/lib/api/client";
import type {
  ApiPaginated,
  ApiSuccess,
  Facility,
  FacilityAnalytics,
  FacilityChangeRequest,
  FacilityMembership,
  PublicDoctor,
  PublicSlot,
} from "@/lib/api/types";

export interface PublicFacilityQuery {
  page?: number;
  limit?: number;
  search?: string;
  type?: "hospital" | "clinic" | "diagnostic_center";
  city?: string;
  department?: string;
  sort?: "name_asc" | "newest";
}

export interface PublicFacilityProfile extends Facility {
  departments: Array<{ id: string; specialty: string }>;
  doctors: PublicDoctor[];
}

export const facilitiesApi = {
  list: (query: PublicFacilityQuery = {}) =>
    api.get<ApiPaginated<Facility>>("/api/facilities", { auth: false, query: { ...query } }),
  get: (id: string) =>
    api.get<ApiSuccess<PublicFacilityProfile>>(`/api/facilities/${id}`, { auth: false }),
  doctors: (id: string) =>
    api.get<ApiSuccess<PublicDoctor[]>>(`/api/facilities/${id}/doctors`, { auth: false }),
  slots: (id: string, query: { localDate?: string; from?: string; to?: string } = {}) =>
    api.get<ApiSuccess<Array<PublicSlot & { doctorId: string; doctorName: string }>>>(
      `/api/facilities/${id}/slots`,
      { auth: false, query: { ...query } },
    ),
};

export const operatorFacilitiesApi = {
  list: () => api.get<ApiSuccess<Facility[]>>("/api/operator/facilities"),
  get: (facilityId: string) =>
    api.get<ApiSuccess<Facility>>(`/api/operator/facilities/${facilityId}`),
  analytics: (facilityId: string) =>
    api.get<ApiSuccess<FacilityAnalytics>>(`/api/operator/facilities/${facilityId}/analytics`),
  changeRequests: (facilityId: string, query: { page?: number; limit?: number; status?: string } = {}) =>
    api.get<ApiPaginated<FacilityChangeRequest>>(
      `/api/operator/facilities/${facilityId}/change-requests`,
      { query: { ...query } },
    ),
  createChangeRequest: (facilityId: string, body: Record<string, string>) =>
    api.post<ApiSuccess<FacilityChangeRequest>>(
      `/api/operator/facilities/${facilityId}/change-requests`,
      body,
    ),
};

export const adminFacilitiesApi = {
  list: (query: { page?: number; limit?: number; search?: string; type?: string; city?: string; status?: string } = {}) =>
    api.get<ApiPaginated<Facility>>("/api/admin/facilities", { query: { ...query } }),
  create: (body: Record<string, unknown>) =>
    api.post<ApiSuccess<Facility>>("/api/admin/facilities", body),
  update: (id: string, body: Record<string, unknown>) =>
    api.patch<ApiSuccess<Facility>>(`/api/admin/facilities/${id}`, body),
  setStatus: (id: string, status: "active" | "suspended") =>
    api.patch<ApiSuccess<Facility>>(`/api/admin/facilities/${id}/status`, { status }),
  operators: (facilityId: string, query: { page?: number; limit?: number; status?: string } = {}) =>
    api.get<ApiPaginated<FacilityMembership>>(`/api/admin/facilities/${facilityId}/operators`, {
      query: { ...query },
    }),
  assignOperator: (facilityId: string, userId: string) =>
    api.post<ApiSuccess<FacilityMembership>>(`/api/admin/facilities/${facilityId}/operators`, { userId }),
  revokeOperator: (facilityId: string, membershipId: string) =>
    api.patch<ApiSuccess<FacilityMembership>>(
      `/api/admin/facilities/${facilityId}/operators/${membershipId}/revoke`,
    ),
  doctors: (facilityId: string, query: { page?: number; limit?: number; status?: string } = {}) =>
    api.get<ApiPaginated<FacilityMembership>>(`/api/admin/facilities/${facilityId}/doctors`, {
      query: { ...query },
    }),
  assignDoctor: (facilityId: string, userId: string) =>
    api.post<ApiSuccess<FacilityMembership>>(`/api/admin/facilities/${facilityId}/doctors`, { userId }),
  revokeDoctor: (facilityId: string, membershipId: string) =>
    api.patch<ApiSuccess<FacilityMembership>>(
      `/api/admin/facilities/${facilityId}/doctors/${membershipId}/revoke`,
    ),
  changeRequests: (facilityId: string, query: { page?: number; limit?: number; status?: string } = {}) =>
    api.get<ApiPaginated<FacilityChangeRequest>>(
      `/api/admin/facilities/${facilityId}/change-requests`,
      { query: { ...query } },
    ),
  reviewChangeRequest: (
    facilityId: string,
    requestId: string,
    body: { action: "approve" | "reject"; rejectionReason?: string },
  ) =>
    api.patch<ApiSuccess<FacilityChangeRequest>>(
      `/api/admin/facilities/${facilityId}/change-requests/${requestId}/review`,
      body,
    ),
};
