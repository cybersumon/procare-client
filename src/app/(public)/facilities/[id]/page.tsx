"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  Building2,
  CalendarClock,
  ChevronRight,
  Mail,
  MapPin,
  Phone,
  Star,
  Stethoscope,
} from "lucide-react";

import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { facilitiesApi } from "@/lib/api/facilities";
import { getFacilityTypeLabel, isOptimizableImage } from "@/lib/media";
import { formatCurrency } from "@/lib/utils";

export default function FacilityProfilePage() {
  const params = useParams<{ id: string }>();
  const facilityId = params.id;
  const [selectedDoctorId, setSelectedDoctorId] = useState<string | null>(null);

  const profileQuery = useQuery({
    queryKey: ["facility-profile", facilityId],
    queryFn: () => facilitiesApi.get(facilityId),
    enabled: Boolean(facilityId),
  });

  const slotsQuery = useQuery({
    queryKey: ["facility-slots", facilityId],
    queryFn: () => facilitiesApi.slots(facilityId),
    enabled: Boolean(facilityId),
  });

  if (profileQuery.isLoading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 md:px-6">
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  if (profileQuery.isError || !profileQuery.data) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 md:px-6">
        <ErrorState
          message={getApiErrorMessage(profileQuery.error)}
          onRetry={() => void profileQuery.refetch()}
        />
      </div>
    );
  }

  const facility = profileQuery.data.data;
  const slots = (slotsQuery.data?.data ?? []).filter(
    (slot) => !selectedDoctorId || slot.doctorId === selectedDoctorId,
  );

  return (
    <div className="mx-auto max-w-7xl px-4 pb-28 pt-6 md:px-6 md:py-10 lg:pb-10">
      {/* Breadcrumb */}
      <nav
        aria-label="Breadcrumb"
        className="mb-5 flex flex-wrap items-center gap-1.5 font-sans text-label-md text-on-surface-variant"
      >
        <Link href="/" className="hover:text-deep-teal">Home</Link>
        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        <Link href="/facilities" className="hover:text-deep-teal">Hospitals &amp; Clinics</Link>
        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="text-deep-teal">{facility.name}</span>
      </nav>

      {/* Hero banner */}
      <section className="mb-6 grid grid-cols-1 overflow-hidden rounded-xl border border-outline bg-surface shadow-soft lg:grid-cols-12">
        <div className="relative h-56 bg-surface-container lg:col-span-5 lg:h-auto lg:min-h-[280px]">
          {isOptimizableImage(facility.imageUrl) ? (
            <Image
              src={facility.imageUrl}
              alt={`${facility.name} exterior`}
              fill
              priority
              sizes="(min-width: 1024px) 42vw, 100vw"
              className="object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-navy-elevated text-mint-accent">
              <Building2 className="h-12 w-12" aria-hidden="true" />
            </div>
          )}
        </div>

        <div className="flex flex-col justify-between gap-4 p-5 sm:p-6 lg:col-span-7">
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {isOptimizableImage(facility.logoUrl) ? (
                <span className="relative h-10 w-10 shrink-0 overflow-hidden rounded-md bg-surface-container">
                  <Image src={facility.logoUrl} alt="" fill sizes="40px" className="object-cover" />
                </span>
              ) : null}
              <span className="rounded-full bg-soft-mint px-3 py-1 font-sans text-label-sm text-deep-teal">
                {getFacilityTypeLabel(facility.type)}
              </span>
            </div>
            <h1 className="font-display text-headline-lg-mobile text-on-surface md:text-headline-lg">
              {facility.name}
            </h1>
            <p className="inline-flex items-center gap-1.5 font-sans text-body-md text-on-surface-variant">
              <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
              {facility.address}, {facility.city}
            </p>
            {facility.description ? (
              <p className="font-sans text-body-md text-on-surface-variant">{facility.description}</p>
            ) : null}
          </div>

          <div className="grid grid-cols-2 gap-4 border-t border-outline pt-4 sm:grid-cols-3">
            <div>
              <div className="font-sans text-label-sm text-on-surface-variant">Departments</div>
              <div className="font-display text-title-lg tabular-nums text-on-surface">
                {facility.departments.length}
              </div>
            </div>
            <div>
              <div className="font-sans text-label-sm text-on-surface-variant">Affiliated Doctors</div>
              <div className="font-display text-title-lg tabular-nums text-on-surface">
                {facility.doctors.length}
              </div>
            </div>
            <div>
              <div className="font-sans text-label-sm text-on-surface-variant">Status</div>
              <div className="font-display text-title-lg text-deep-teal">Active</div>
            </div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-8">
        {/* Left content */}
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-8">
          {/* Departments */}
          <section className="flex flex-col gap-4 rounded-xl border border-outline bg-surface p-5 sm:p-6">
            <h2 className="font-display text-title-lg text-on-surface">Medical Departments</h2>
            {facility.departments.length === 0 ? (
              <EmptyState title="No departments listed" />
            ) : (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {facility.departments.map((department) => (
                  <div
                    key={department.id}
                    className="rounded-lg border border-outline bg-background p-3"
                  >
                    <div className="font-sans text-label-md text-on-surface">
                      {department.specialty}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Affiliated doctors */}
          <section id="affiliated-doctors" className="flex flex-col gap-4 rounded-xl border border-outline bg-surface p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-title-lg text-on-surface">Affiliated Specialists</h2>
              <Link href="/doctors" className="font-sans text-label-md text-primary hover:underline">
                View all doctors
              </Link>
            </div>
            {facility.doctors.length === 0 ? (
              <EmptyState
                title="No affiliated doctors"
                description="This facility has no eligible affiliated doctors yet."
              />
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {facility.doctors.map((doctor) => (
                  <article
                    key={doctor.id}
                    className="flex items-center gap-3 rounded-xl border border-outline p-4"
                  >
                    {isOptimizableImage(doctor.avatarUrl) ? (
                      <span className="relative h-20 w-16 shrink-0 overflow-hidden rounded-lg bg-surface-container">
                        <Image
                          src={doctor.avatarUrl}
                          alt={doctor.name}
                          fill
                          sizes="64px"
                          className="object-cover object-top"
                        />
                      </span>
                    ) : (
                      <span className="flex h-20 w-16 shrink-0 items-center justify-center rounded-lg bg-surface-container text-primary">
                        <Stethoscope className="h-6 w-6" aria-hidden="true" />
                      </span>
                    )}
                    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="font-sans text-label-sm text-primary">{doctor.specialty}</span>
                      <h3 className="truncate font-display text-title-md text-on-surface">
                        {doctor.name}
                      </h3>
                      <span className="font-sans text-body-sm tabular-nums text-on-surface-variant">
                        {formatCurrency(doctor.consultationFee)}
                        {doctor.averageRating !== null
                          ? ` • ${doctor.averageRating.toFixed(1)} ★`
                          : ""}
                      </span>
                      <div className="mt-1 flex flex-wrap gap-2">
                        <Link
                          href={`/doctors/${doctor.id}`}
                          className="font-sans text-label-sm text-deep-teal hover:underline"
                        >
                          View Profile
                        </Link>
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedDoctorId((current) =>
                              current === doctor.id ? null : doctor.id,
                            )
                          }
                          className="font-sans text-label-sm text-deep-teal hover:underline"
                        >
                          {selectedDoctorId === doctor.id ? "Showing slots" : "Show slots"}
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          {/* Available slots */}
          <section className="flex flex-col gap-4 rounded-xl border border-outline bg-surface p-5 sm:p-6">
            <h2 className="flex items-center gap-2 font-display text-title-lg text-on-surface">
              <CalendarClock className="h-5 w-5 text-primary" aria-hidden="true" />
              Available appointment slots
            </h2>
            {slotsQuery.isLoading ? (
              <Skeleton className="h-24 w-full" />
            ) : slotsQuery.isError ? (
              <ErrorState
                message={getApiErrorMessage(slotsQuery.error)}
                onRetry={() => void slotsQuery.refetch()}
              />
            ) : slots.length === 0 ? (
              <EmptyState
                title="No available slots"
                description="There are no upcoming available slots for this selection."
              />
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {slots.map((slot) => (
                  <div
                    key={`${slot.doctorId}-${slot.slotId}`}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-outline bg-background p-4 text-sm"
                  >
                    <div>
                      <p className="font-sans font-medium text-on-surface">{slot.doctorName}</p>
                      <p className="font-sans text-body-sm text-on-surface-variant">
                        {slot.localDate} · {slot.start}–{slot.end} ·{" "}
                        {slot.mode === "online" ? "Online" : "In-Person"}
                      </p>
                      <p className="font-sans text-body-sm text-on-surface">
                        {formatCurrency(slot.fee)}
                      </p>
                    </div>
                    <Link
                      href={`/doctors/${slot.doctorId}/book?slotId=${encodeURIComponent(slot.slotId)}&facilityId=${facility.id}`}
                      className="rounded-full bg-deep-teal px-4 py-2 font-sans text-label-md text-on-primary transition-colors hover:bg-primary"
                    >
                      Book appointment
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right contact panel */}
        <aside className="flex flex-col gap-4 rounded-xl border border-outline bg-surface p-5 shadow-soft lg:sticky lg:top-24 lg:col-span-4">
          <h2 className="font-display text-title-lg text-on-surface">Facility Information</h2>
          <div className="flex flex-col gap-3 text-sm">
            <p className="flex items-start gap-2 font-sans text-body-sm text-on-surface-variant">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              {facility.address}, {facility.city}
            </p>
            {facility.phone ? (
              <p className="flex items-center gap-2 font-sans text-body-sm text-on-surface-variant">
                <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
                {facility.phone}
              </p>
            ) : null}
            {facility.email ? (
              <p className="flex items-center gap-2 font-sans text-body-sm text-on-surface-variant">
                <Mail className="h-4 w-4 shrink-0" aria-hidden="true" />
                {facility.email}
              </p>
            ) : null}
            {facility.website ? (
              <a
                href={facility.website}
                target="_blank"
                rel="noreferrer"
                className="font-sans text-body-sm text-deep-teal hover:underline"
              >
                {facility.website}
              </a>
            ) : null}
          </div>
          <Link
            href="#affiliated-doctors"
            className="w-full rounded-full bg-deep-teal px-6 py-3 text-center font-sans text-label-lg text-on-primary transition-colors hover:bg-primary"
          >
            Browse Doctors
          </Link>
        </aside>
      </div>

      {/* Mobile sticky CTA */}
      <div className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-between gap-3 border-t border-outline bg-surface/95 px-4 py-3 backdrop-blur-md lg:hidden">
        <div>
          <div className="font-sans text-label-sm text-on-surface-variant">Affiliated Specialists</div>
          <div className="font-display text-title-lg tabular-nums text-deep-teal">
            {facility.doctors.length} Doctors
          </div>
        </div>
        <Link
          href="#affiliated-doctors"
          className="flex-1 rounded-full bg-deep-teal px-6 py-3 text-center font-sans text-label-lg text-on-primary"
        >
          Browse Doctors
        </Link>
      </div>
    </div>
  );
}
