import { api } from "@/lib/api/client";
import type { ApiSuccess, Facility, PublicDoctor, PublicSlot } from "@/lib/api/types";

/** GET /api/facilities/:id — operator-visible facility profile (departments + doctors সহ)। */
export interface OperatorFacilityProfile extends Facility {
  departments: Array<{ id: string; specialty: string }>;
  doctors: PublicDoctor[];
}

/** GET /api/facilities/:id/slots — affiliated doctor-দের available slot (doctorId সহ)। */
export type OperatorFacilitySlot = PublicSlot & { doctorId: string; doctorName: string };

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
};
