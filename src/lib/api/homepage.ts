import { api } from "@/lib/api/client";
import type { ApiSuccess, Facility, PublicDoctor } from "@/lib/api/types";

/** Backend homepage specialty aggregate — actual eligible doctor count per specialty. */
export interface HomepageSpecialty {
  specialty: string;
  doctorCount: number;
}

/** Backend homepage statistics — actual database counts, never fabricated. */
export interface HomepageStatistics {
  eligibleDoctors: number;
  activeFacilities: number;
  specialties: number;
  completedAppointments: number;
}

/** Public testimonial DTO — patient identity is never included by the backend. */
export interface HomepageTestimonial {
  id: string;
  rating: number;
  feedback: string;
  createdAt: string;
  doctorName: string;
  doctorSpecialty: string;
}

/** GET /api/homepage response data — matches procare-server getPublicHomepage. */
export interface HomepageData {
  heroDoctors: PublicDoctor[];
  featuredSpecialists: PublicDoctor[];
  featuredFacilities: Facility[];
  specialties: HomepageSpecialty[];
  statistics: HomepageStatistics;
  testimonials: HomepageTestimonial[];
}

export const homepageApi = {
  get: () => api.get<ApiSuccess<HomepageData>>("/api/homepage", { auth: false }),
};
