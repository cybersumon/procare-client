import { api } from "@/lib/api/client";
import type { ApiPaginated, ApiSuccess, PublicDoctor, PublicSlot } from "@/lib/api/types";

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
