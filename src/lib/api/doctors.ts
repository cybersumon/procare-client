import { api, apiUploadImage } from "@/lib/api/client";
import type { ApiPaginated, ApiSuccess, PublicDoctor, PublicSlot } from "@/lib/api/types";

/** Admin doctor application record — backend /api/admin/doctor-applications shape। */
export interface AdminDoctorApplication {
  id: string;
  userId: string;
  name: string;
  specialty: string;
  clinic: string;
  city: string;
  qualifications: string;
  consultationFee: number;
  avatarUrl?: string | null;
  verificationStatus: "pending" | "approved" | "rejected";
  verifiedBadge: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PublicDoctorQuery {
  page?: number;
  limit?: number;
  name?: string;
  specialty?: string;
  city?: string;
  minFee?: number;
  maxFee?: number;
  sort?: "newest" | "fee_asc" | "fee_desc" | "rating_desc";
}

export const doctorsApi = {
  list: (query: PublicDoctorQuery = {}) =>
    api.get<ApiPaginated<PublicDoctor>>("/api/doctors", { auth: false, query: { ...query } }),
  get: (id: string) =>
    api.get<ApiSuccess<PublicDoctor>>(`/api/doctors/${id}`, { auth: false }),
  slots: (id: string, query: { localDate?: string; from?: string; to?: string } = {}) =>
    api.get<ApiSuccess<PublicSlot[]>>(`/api/doctors/${id}/slots`, { auth: false, query: { ...query } }),
};

export const adminDoctorsApi = {
  list: (query: { page?: number; limit?: number; status?: string; search?: string } = {}) =>
    api.get<ApiPaginated<AdminDoctorApplication>>("/api/admin/doctor-applications", {
      query: { ...query },
    }),
  uploadAvatar: (doctorId: string, file: File) =>
    apiUploadImage<ApiSuccess<{ id: string; avatarUrl: string }>>(
      `/api/admin/doctors/${doctorId}/avatar`,
      file,
    ),
};
