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
  /** Backend rest-spread করে; optional কারণ পুরোনো record-এ নাও থাকতে পারে। */
  registrationNumber?: string;
  bio?: string | null;
  experienceYears?: number;
  languages?: string[];
  conditionsTreated?: string[];
  rejectionReason?: string | null;
  reviewedAt?: string | null;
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
  /** ন্যূনতম অভিজ্ঞতা (বছর)। */
  minExperience?: number;
  /** আসন্ন available slot আছে কিনা — online / in_person / যেকোনো। */
  availability?: "any" | "online" | "in_person";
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
  get: (doctorId: string) =>
    api.get<ApiSuccess<AdminDoctorApplication>>(
      `/api/admin/doctor-applications/${encodeURIComponent(doctorId)}`,
    ),
  review: (
    doctorId: string,
    body: { action: "approve" | "reject"; rejectionReason?: string },
  ) =>
    api.patch<{ success: true; verificationStatus: string; verifiedBadge: boolean }>(
      `/api/admin/doctor-applications/${encodeURIComponent(doctorId)}/review`,
      body,
    ),
  setBadge: (doctorId: string, verifiedBadge: boolean) =>
    api.patch<{ success: true; verifiedBadge: boolean }>(
      `/api/admin/doctors/${encodeURIComponent(doctorId)}/badge`,
      { verifiedBadge },
    ),
  uploadAvatar: (doctorId: string, file: File) =>
    apiUploadImage<ApiSuccess<{ id: string; avatarUrl: string }>>(
      `/api/admin/doctors/${doctorId}/avatar`,
      file,
    ),
};
