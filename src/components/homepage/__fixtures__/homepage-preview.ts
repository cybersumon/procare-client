import type { HomepageData } from "@/lib/api/homepage";
import type { Facility, PublicDoctor } from "@/lib/api/types";

import heroImage from "./doctor-hero.jpg";

/**
 * Development-only homepage preview fixture।
 * শুধু `NODE_ENV === "development"` ও `?preview=populated` হলে dynamic import হয়;
 * production build-এ এই module বা এর image bundle হয় না।
 */
const PREVIEW_IMAGE = heroImage.src;

function doctor(
  id: string,
  name: string,
  specialty: string,
  overrides: Partial<PublicDoctor> = {},
): PublicDoctor {
  return {
    id,
    userId: `preview-user-${id}`,
    name,
    specialty,
    clinic: "Preview Medical Center",
    city: "Dhaka",
    qualifications: "MBBS, FCPS",
    consultationFee: 1200,
    avatarUrl: PREVIEW_IMAGE,
    bio: null,
    experienceYears: 12,
    languages: ["English", "Bangla"],
    conditionsTreated: [],
    averageRating: 4.9,
    reviewCount: 128,
    verifiedBadge: true,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

function facility(id: string, name: string, type: Facility["type"], city: string): Facility {
  return {
    id,
    name,
    slug: id,
    type,
    description: "Development preview facility.",
    address: "Preview Road",
    city,
    phone: null,
    email: null,
    website: null,
    logoUrl: null,
    imageUrl: null,
    departmentIds: [],
    status: "active",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  };
}

export const HOMEPAGE_PREVIEW_DATA: HomepageData = {
  heroDoctors: [
    doctor("preview-hero-1", "Dr. Farhana Yasmin", "Cardiology"),
    doctor("preview-hero-2", "Dr. Mahmudul Hasan", "Neurology", { consultationFee: 1000 }),
    doctor("preview-hero-3", "Dr. Rafiqul Alam", "Dermatology", { consultationFee: 1100 }),
    doctor("preview-hero-4", "Dr. Tariqul Islam", "Orthopedics", { consultationFee: 900 }),
  ],
  featuredSpecialists: [
    doctor("preview-spec-1", "Dr. Farhana Yasmin", "Cardiology"),
    doctor("preview-spec-2", "Dr. Mahmudul Hasan", "Neurology", { consultationFee: 1000 }),
    doctor("preview-spec-3", "Dr. Rafiqul Alam", "Dermatology", { consultationFee: 1100 }),
    doctor("preview-spec-4", "Dr. Tariqul Islam", "Orthopedics", { consultationFee: 900 }),
    doctor("preview-spec-5", "Dr. Salma Akter", "Gynecology", { consultationFee: 1000 }),
    doctor("preview-spec-6", "Dr. Nusrat Jahan", "Pediatrics", { consultationFee: 800 }),
  ],
  featuredFacilities: [
    facility("preview-fac-1", "Padma Specialized Hospital", "clinic", "Dhaka"),
    facility("preview-fac-2", "Chattogram Care Clinic", "clinic", "Chattogram"),
    facility("preview-fac-3", "Surma Diagnostic & Imaging", "diagnostic_center", "Sylhet"),
  ],
  specialties: [
    { specialty: "Cardiology", doctorCount: 3 },
    { specialty: "Neurology", doctorCount: 2 },
    { specialty: "Dermatology", doctorCount: 2 },
    { specialty: "Orthopedics", doctorCount: 2 },
    { specialty: "Pediatrics", doctorCount: 2 },
    { specialty: "Gynecology", doctorCount: 2 },
  ],
  statistics: {
    eligibleDoctors: 120,
    activeFacilities: 35,
    specialties: 10,
    completedAppointments: 480,
  },
  testimonials: [],
};
