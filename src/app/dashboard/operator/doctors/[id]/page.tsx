"use client";

import { useMemo } from "react";
import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, BadgeCheck, Lock, Stethoscope } from "lucide-react";

import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { operatorFacilitiesApi } from "@/lib/api/facilities";
import { operatorApi } from "@/lib/api/operator";
import { useAuth } from "@/lib/auth/session";
import { formatSlotTime } from "@/lib/booking";
import { addDays, dhakaToday, formatDoctorDate } from "@/lib/doctor";
import { summarizeSlotSchedule } from "@/lib/operator";
import { isOptimizableImage } from "@/lib/media";
import { formatCurrency } from "@/lib/utils";

export default function OperatorDoctorDetailsPage() {
  const params = useParams<{ id: string }>();
  const doctorId = params.id;
  const { user } = useAuth();
  const today = dhakaToday();
  const weekEnd = addDays(today, 7);

  const facilitiesQuery = useQuery({
    queryKey: ["operator-facilities"],
    queryFn: () => operatorFacilitiesApi.list(),
    enabled: user?.role === "operator",
  });

  const facilities = useMemo(() => facilitiesQuery.data?.data ?? [], [facilitiesQuery.data]);

  // Assigned facility গুলোর doctor list থেকে এই doctor খুঁজি — unauthorized doctor 404/absent।
  const doctorsQuery = useQuery({
    queryKey: ["operator-affiliated-doctors", facilities.map((item) => item.id)],
    queryFn: async () => {
      const results = await Promise.all(
        facilities.map(async (facility) => {
          try {
            const response = await operatorApi.facilityDoctors(facility.id);
            return { facilityId: facility.id, facilityName: facility.name, doctors: response.data };
          } catch {
            return { facilityId: facility.id, facilityName: facility.name, doctors: [] };
          }
        }),
      );
      return results;
    },
    enabled: facilities.length > 0,
    retry: false,
  });

  const affiliation = useMemo(() => {
    const entries = doctorsQuery.data ?? [];
    const matchedFacilities: Array<{ id: string; name: string }> = [];
    let doctor = null as (typeof entries)[number]["doctors"][number] | null;
    for (const entry of entries) {
      const found = entry.doctors.find((item) => item.id === doctorId);
      if (found) {
        doctor = found;
        matchedFacilities.push({ id: entry.facilityId, name: entry.facilityName });
      }
    }
    return doctor ? { doctor, facilities: matchedFacilities } : null;
  }, [doctorsQuery.data, doctorId]);

  const primaryFacilityId = affiliation?.facilities[0]?.id ?? "";

  const slotsQuery = useQuery({
    queryKey: ["operator-doctor-slots", primaryFacilityId, today, weekEnd],
    queryFn: () => operatorApi.facilitySlots(primaryFacilityId, { from: today, to: weekEnd }),
    enabled: Boolean(primaryFacilityId),
    retry: false,
  });

  const doctorSlots = useMemo(
    () => (slotsQuery.data?.data ?? []).filter((slot) => slot.doctorId === doctorId),
    [slotsQuery.data, doctorId],
  );

  const todaySlots = doctorSlots.filter((slot) => slot.localDate === today);

  if (user && user.role !== "operator") {
    return <ErrorState message="This page is available to facility operators only." />;
  }

  const isLoading = facilitiesQuery.isLoading || (facilities.length > 0 && doctorsQuery.isLoading);

  if (isLoading) {
    return (
      <div className="flex flex-col gap-6">
        <Skeleton className="h-32 w-full rounded-2xl" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Skeleton className="h-64 rounded-2xl lg:col-span-8" />
          <Skeleton className="h-64 rounded-2xl lg:col-span-4" />
        </div>
      </div>
    );
  }

  if (facilitiesQuery.isError || doctorsQuery.isError) {
    return (
      <ErrorState
        message={getApiErrorMessage(facilitiesQuery.error ?? doctorsQuery.error)}
        onRetry={() => {
          void facilitiesQuery.refetch();
          void doctorsQuery.refetch();
        }}
      />
    );
  }

  if (!affiliation) {
    return (
      <div className="flex flex-col gap-4">
        <Link
          href="/dashboard/operator/doctors"
          className="inline-flex w-fit items-center gap-1.5 font-sans text-label-md text-deep-teal hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Affiliated Doctors
        </Link>
        <EmptyState
          title="Doctor not authorized"
          description="This doctor is not affiliated with any of your assigned facilities."
        />
      </div>
    );
  }

  const { doctor, facilities: doctorFacilities } = affiliation;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <Link
          href="/dashboard/operator/doctors"
          className="inline-flex w-fit items-center gap-1.5 font-sans text-label-md text-deep-teal hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Affiliated Doctors
        </Link>
        <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
          Doctor Details
        </h1>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-mint-accent bg-soft-mint px-4 py-3">
        <span className="flex items-start gap-2 font-sans text-body-sm text-deep-teal">
          <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          Read-only specialist view: Operators cannot modify doctor credentials, BM&amp;DC
          verification status, or personal contact details.
        </span>
        <span className="shrink-0 rounded-full border border-mint-accent bg-surface px-2.5 py-0.5 font-sans text-label-md text-deep-teal">
          Admin-Controlled
        </span>
      </div>

      {/* Doctor header */}
      <section className="flex flex-wrap items-center justify-between gap-5 rounded-2xl border border-outline bg-surface p-5 lg:p-6">
        <div className="flex min-w-0 items-center gap-4">
          {isOptimizableImage(doctor.avatarUrl) ? (
            <span className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl border border-mint-accent bg-soft-mint">
              <Image
                src={doctor.avatarUrl as string}
                alt={doctor.name}
                fill
                sizes="80px"
                className="object-cover"
              />
            </span>
          ) : (
            <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border border-mint-accent bg-soft-mint text-deep-teal">
              <Stethoscope className="h-8 w-8" aria-hidden="true" />
            </span>
          )}
          <div className="flex min-w-0 flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-title-lg text-on-surface">{doctor.name}</h2>
              {doctor.verifiedBadge ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-soft-mint px-2.5 py-0.5 font-sans text-label-md text-deep-teal">
                  <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  BM&amp;DC Verified
                </span>
              ) : null}
            </div>
            <p className="font-sans text-body-md text-deep-teal">{doctor.specialty}</p>
            <p className="font-sans text-body-sm text-on-surface-variant">
              {doctor.qualifications}
              {typeof doctor.experienceYears === "number"
                ? ` • ${doctor.experienceYears} years experience`
                : ""}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-5">
          <div className="flex flex-col items-end">
            <span className="font-sans text-body-sm text-on-surface-variant">Consultation Fee</span>
            <span className="font-display text-title-lg tabular-nums text-on-surface">
              {formatCurrency(doctor.consultationFee)}
            </span>
          </div>
          <Link
            href={`/doctors/${doctor.id}`}
            className="whitespace-nowrap rounded-full bg-deep-teal px-5 py-2.5 font-sans text-label-md text-on-primary transition-colors hover:bg-primary"
          >
            Public Profile
          </Link>
        </div>
      </section>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left column */}
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-8">
          {/* Schedule & slots */}
          <section className="flex flex-col gap-4 rounded-2xl border border-outline bg-surface p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-title-md text-on-surface">
                  Consultation Schedule &amp; Available Slots
                </h2>
                <p className="font-sans text-body-sm text-on-surface-variant">
                  {doctorFacilities.map((item) => item.name).join(", ")}
                </p>
              </div>
              <span className="rounded-full border border-outline bg-background px-2.5 py-0.5 font-sans text-label-md text-on-surface-variant">
                Next 7 days
              </span>
            </div>

            {slotsQuery.isLoading ? (
              <Skeleton className="h-24 w-full" />
            ) : slotsQuery.isError ? (
              <p className="font-sans text-body-sm text-on-surface-variant">
                {getApiErrorMessage(slotsQuery.error)}
              </p>
            ) : doctorSlots.length === 0 ? (
              <EmptyState
                title="No available slots"
                description="No open slots published for this doctor in the next 7 days."
              />
            ) : (
              <>
                <p className="font-sans text-body-sm tabular-nums text-on-surface-variant">
                  {summarizeSlotSchedule(doctorSlots)}
                </p>
                <div className="flex flex-col gap-3">
                  {Array.from(new Set(doctorSlots.map((slot) => slot.localDate))).map((date) => {
                    const daySlots = doctorSlots
                      .filter((slot) => slot.localDate === date)
                      .sort((a, b) => a.start.localeCompare(b.start));
                    return (
                      <div key={date} className="flex flex-col gap-2">
                        <span className="font-sans text-label-md tabular-nums text-on-surface-variant">
                          {formatDoctorDate(date, { weekday: true, year: true })}
                        </span>
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                          {daySlots.map((slot) => (
                            <div
                              key={slot.slotId}
                              className="flex items-center justify-between gap-2 rounded-xl border border-mint-accent bg-soft-mint px-3 py-2"
                            >
                              <span className="font-sans text-label-md tabular-nums text-deep-teal">
                                {formatSlotTime(slot.start)}
                              </span>
                              <span className="font-sans text-label-md text-deep-teal">Open</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </section>

          {/* Today's slots */}
          <section className="flex flex-col gap-3 rounded-2xl border border-outline bg-surface p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-title-md text-on-surface">Today&apos;s Slots</h2>
              <span className="font-sans text-body-sm tabular-nums text-on-surface-variant">
                {formatDoctorDate(today, { weekday: true })}
              </span>
            </div>
            {todaySlots.length === 0 ? (
              <p className="font-sans text-body-sm text-on-surface-variant">
                No open slots today.
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {todaySlots
                  .slice()
                  .sort((a, b) => a.start.localeCompare(b.start))
                  .map((slot) => (
                    <div
                      key={slot.slotId}
                      className="flex items-center justify-between gap-2 rounded-xl border border-mint-accent bg-soft-mint px-3 py-2"
                    >
                      <span className="font-sans text-label-md tabular-nums text-deep-teal">
                        {formatSlotTime(slot.start)}
                      </span>
                      <span className="font-sans text-label-md text-deep-teal">Open</span>
                    </div>
                  ))}
              </div>
            )}
          </section>
        </div>

        {/* Right column */}
        <aside className="flex min-w-0 flex-col gap-6 lg:col-span-4">
          <section className="flex flex-col gap-3 rounded-2xl border border-outline bg-surface p-5">
            <h2 className="font-display text-title-md text-on-surface">Facility Affiliation</h2>
            {doctorFacilities.map((facility) => (
              <Link
                key={facility.id}
                href={`/dashboard/operator/facilities/${facility.id}`}
                className="flex items-center justify-between gap-2 rounded-lg border border-outline bg-background p-3 transition-colors hover:bg-surface-container"
              >
                <span className="truncate font-sans text-label-lg text-on-surface">
                  {facility.name}
                </span>
                <span className="shrink-0 rounded-full border border-mint-accent bg-soft-mint px-2 py-0.5 font-sans text-label-sm text-deep-teal">
                  Active
                </span>
              </Link>
            ))}
            <p className="font-sans text-body-sm text-on-surface-variant">
              Affiliations are admin-controlled and cannot be changed by operators.
            </p>
          </section>

          <section className="flex flex-col gap-3 rounded-2xl border border-outline bg-surface p-5">
            <h2 className="font-display text-title-md text-on-surface">Professional Summary</h2>
            <div className="flex justify-between gap-2 font-sans text-body-sm">
              <span className="text-on-surface-variant">Specialty</span>
              <span className="text-right text-on-surface">{doctor.specialty}</span>
            </div>
            <div className="flex justify-between gap-2 font-sans text-body-sm">
              <span className="text-on-surface-variant">Clinic</span>
              <span className="text-right text-on-surface">{doctor.clinic}</span>
            </div>
            <div className="flex justify-between gap-2 font-sans text-body-sm">
              <span className="text-on-surface-variant">City</span>
              <span className="text-right text-on-surface">{doctor.city}</span>
            </div>
            <div className="flex justify-between gap-2 font-sans text-body-sm">
              <span className="text-on-surface-variant">Rating</span>
              <span className="text-right tabular-nums text-on-surface">
                {doctor.averageRating !== null
                  ? `${doctor.averageRating.toFixed(1)} (${doctor.reviewCount})`
                  : "No reviews"}
              </span>
            </div>
            {doctor.languages && doctor.languages.length > 0 ? (
              <div className="flex justify-between gap-2 font-sans text-body-sm">
                <span className="text-on-surface-variant">Languages</span>
                <span className="text-right text-on-surface">{doctor.languages.join(", ")}</span>
              </div>
            ) : null}
            {doctor.conditionsTreated && doctor.conditionsTreated.length > 0 ? (
              <div className="flex flex-col gap-1">
                <span className="font-sans text-body-sm text-on-surface-variant">
                  Conditions Treated
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {doctor.conditionsTreated.map((condition) => (
                    <span
                      key={condition}
                      className="rounded-full border border-outline bg-background px-2.5 py-0.5 font-sans text-label-sm text-on-surface"
                    >
                      {condition}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
          </section>
        </aside>
      </div>
    </div>
  );
}
