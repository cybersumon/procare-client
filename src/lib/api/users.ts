import { api, apiUploadImage } from "@/lib/api/client";
import type { ApiSuccess } from "@/lib/api/types";

/** GET /api/users/me/profile — backend serializeUserProfile shape। */
export interface UserProfile {
  id: string;
  name: string;
  email: string;
  bio: string | null;
  phone: string | null;
  avatarUrl: string | null;
}

/** PATCH /api/users/me/profile — backend userProfilePatchSchema (name, bio, phone)। */
export interface UserProfilePatch {
  name?: string;
  bio?: string | null;
  phone?: string | null;
}

/** GET/PATCH /api/users/me/medical-profile — backend patientMedicalProfile shape। */
export interface PatientMedicalProfile {
  bloodGroup: "A+" | "A-" | "B+" | "B-" | "AB+" | "AB-" | "O+" | "O-" | null;
  allergies: string[];
  conditions: string[];
  medicines: string[];
}

export const usersApi = {
  profile: () => api.get<ApiSuccess<UserProfile>>("/api/users/me/profile"),
  updateProfile: (body: UserProfilePatch) =>
    api.patch<ApiSuccess<UserProfile>>("/api/users/me/profile", body),
  /** Raw binary avatar upload — backend ImgBB-এ আপলোড করে avatarUrl ফেরত দেয়। */
  uploadAvatar: (file: File) =>
    apiUploadImage<ApiSuccess<UserProfile>>("/api/users/me/avatar", file),
  medicalProfile: () =>
    api.get<ApiSuccess<PatientMedicalProfile>>("/api/users/me/medical-profile"),
  updateMedicalProfile: (body: Partial<PatientMedicalProfile>) =>
    api.patch<ApiSuccess<PatientMedicalProfile>>("/api/users/me/medical-profile", body),
};
