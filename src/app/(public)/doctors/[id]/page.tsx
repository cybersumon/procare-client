"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  BadgeCheck,
  CalendarClock,
  ChevronRight,
  MapPin,
  Star,
  Stethoscope,
} from "lucide-react";

import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { SaveDoctorButton } from "@/components/public/save-doctor-button";
import { getApiErrorMessage } from "@/lib/api/client";
import { doctorsApi } from "@/lib/api/doctors";
import { facilitiesApi } from "@/lib/api/facilities";
import { useAuth } from "@/lib/auth/session";
import { isOptimizableImage } from "@/lib/media";
import { formatCurrency } from "@/lib/utils";

export default function DoctorProfilePage() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user } = useAuth();
  const doctorId = params.id;

  const preselectedSlotId = searchParams.get("slotId");
  const preselectedFacilityId = searchParams.get("facilityId");

  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(preselectedSlotId);
  const [bookingError, setBookingError] = useState<string | null>(null);

  const doctorQuery = useQuery({
    queryKey: ["doctor-profile", doctorId],
    queryFn: () => doctorsApi.get(doctorId),
    enabled: Boolean(doctorId),
  });

  const slotsQuery = useQuery({
    queryKey: ["doctor-slots", doctorId],
    queryFn: () => doctorsApi.slots(doctorId),
    enabled: Boolean(doctorId),
  });

  const facilityQuery = useQuery({
    queryKey: ["facility-for-booking", preselectedFacilityId],
    queryFn: () => facilitiesApi.get(preselectedFacilityId as string),
    enabled: Boolean(preselectedFacilityId),
  });

  const slots = slotsQuery.data?.data ?? [];
  const selectedSlot = useMemo(
    () => slotsQuery.data?.data.find((slot) => slot.slotId === selectedSlotId) ?? null,
    [slotsQuery.data, selectedSlotId],
  );

  const effectiveFacilityId = selectedSlot?.facilityId ?? preselectedFacilityId ?? undefined;

  // Booking এখন dedicated booking পেজে হয় — auth, slot ও facility context query-তে সংরক্ষণ করি।
  const handleBook = () => {
    setBookingError(null);
    if (!selectedSlot) {
      setBookingError("Please select an available slot.");
      return;
    }
    const query = new URLSearchParams({ slotId: selectedSlot.slotId });
    if (effectiveFacilityId) query.set("facilityId", effectiveFacilityId);
    const target = `/doctors/${doctorId}/book?${query.toString()}`;
    if (!user) {
      router.push(`/login?next=${encodeURIComponent(target)}`);
      return;
    }
    router.push(target);
  };

  if (doctorQuery.isLoading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 md:px-6">
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  if (doctorQuery.isError || !doctorQuery.data) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 md:px-6">
        <ErrorState
          message={getApiErrorMessage(doctorQuery.error)}
          onRetry={() => void doctorQuery.refetch()}
        />
      </div>
    );
  }

  const doctor = doctorQuery.data.data;
  const specialtyLine =
    typeof doctor.experienceYears === "number"
      ? `${doctor.specialty} • ${doctor.experienceYears} years experience`
      : doctor.specialty;

  return (
    <div className="mx-auto max-w-7xl px-4 pb-28 pt-6 md:px-6 md:py-10 lg:pb-10">
      {/* Breadcrumb */}
      <nav
        aria-label="Breadcrumb"
        className="mb-5 flex flex-wrap items-center gap-1.5 font-sans text-label-md text-on-surface-variant"
      >
        <Link href="/" className="hover:text-deep-teal">Home</Link>
        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        <Link href="/doctors" className="hover:text-deep-teal">Find Doctors</Link>
        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="text-deep-teal">{doctor.name}</span>
      </nav>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-8">
        {/* Left content */}
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-8">
          {/* Hero card */}
          <section className="flex flex-col gap-5 rounded-xl border border-outline bg-surface p-5 shadow-soft sm:flex-row sm:items-start sm:p-6">
            <div className="relative mx-auto shrink-0 sm:mx-0">
              {isOptimizableImage(doctor.avatarUrl) ? (
                <div className="relative h-56 w-44 overflow-hidden rounded-xl bg-surface-container">
                  <Image
                    src={doctor.avatarUrl}
                    alt={doctor.name}
                    fill
                    priority
                    sizes="176px"
                    className="object-cover object-top"
                  />
                </div>
              ) : (
                <div className="flex h-56 w-44 items-center justify-center rounded-xl bg-surface-container text-primary">
                  <Stethoscope className="h-12 w-12" aria-hidden="true" />
                </div>
              )}
              {doctor.verifiedBadge ? (
                <span className="absolute -bottom-3 left-1/2 inline-flex -translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-full border border-outline bg-soft-mint px-3 py-1 font-sans text-label-sm text-deep-teal shadow-soft">
                  <BadgeCheck className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  Verified
                </span>
              ) : null}
            </div>

            <div className="flex flex-1 flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-sans text-label-md text-primary">{specialtyLine}</span>
                {doctor.averageRating !== null ? (
                  <span className="inline-flex items-center gap-1 font-sans text-label-md tabular-nums text-on-surface">
                    <Star className="h-4 w-4 text-warning" aria-hidden="true" />
                    {doctor.averageRating.toFixed(1)} ({doctor.reviewCount} reviews)
                  </span>
                ) : null}
              </div>
              <h1 className="font-display text-headline-lg-mobile text-on-surface md:text-headline-lg">
                {doctor.name}
              </h1>
              {doctor.qualifications ? (
                <p className="font-sans text-body-md text-on-surface-variant">{doctor.qualifications}</p>
              ) : null}
              <p className="inline-flex items-center gap-1.5 font-sans text-body-sm text-on-surface-variant">
                <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
                {doctor.clinic}, {doctor.city}
              </p>
              {doctor.conditionsTreated && doctor.conditionsTreated.length > 0 ? (
                <div className="flex flex-wrap gap-2 pt-2">
                  {doctor.conditionsTreated.map((condition) => (
                    <span
                      key={condition}
                      className="rounded-full border border-outline bg-background px-3 py-1.5 font-sans text-label-sm text-on-surface"
                    >
                      {condition}
                    </span>
                  ))}
                </div>
              ) : null}
            </div>
          </section>

          {/* About & credentials */}
          <section className="flex flex-col gap-4 rounded-xl border border-outline bg-surface p-5 sm:p-6">
            <h2 className="font-display text-title-lg text-on-surface">About &amp; Clinical Background</h2>
            {doctor.bio ? (
              <p className="text-pretty font-sans text-body-md text-on-surface-variant">{doctor.bio}</p>
            ) : (
              <p className="font-sans text-body-sm text-on-surface-variant">
                No biography has been provided for this profile.
              </p>
            )}
            <div className="grid grid-cols-1 gap-4 border-t border-outline pt-4 sm:grid-cols-2">
              <div>
                <h3 className="mb-1 font-sans text-label-md text-on-surface">Qualifications</h3>
                <p className="font-sans text-body-sm text-on-surface-variant">
                  {doctor.qualifications || "Not provided"}
                </p>
              </div>
              <div>
                <h3 className="mb-1 font-sans text-label-md text-on-surface">Languages</h3>
                <p className="font-sans text-body-sm text-on-surface-variant">
                  {doctor.languages && doctor.languages.length > 0
                    ? doctor.languages.join(", ")
                    : "Not provided"}
                </p>
              </div>
            </div>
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
              <EmptyState title="No available slots" description="Please check back later." />
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {slots.map((slot) => {
                  const active = slot.slotId === selectedSlotId;
                  return (
                    <button
                      key={slot.slotId}
                      type="button"
                      onClick={() => setSelectedSlotId(slot.slotId)}
                      aria-pressed={active}
                      className={`rounded-xl border p-4 text-left text-sm transition-colors ${
                        active
                          ? "border-primary bg-soft-mint"
                          : "border-outline bg-background hover:border-primary"
                      }`}
                    >
                      <p className="font-sans font-medium text-on-surface">
                        {slot.localDate} · {slot.start}–{slot.end}
                      </p>
                      <p className="font-sans text-body-sm text-on-surface-variant">
                        {slot.mode === "online" ? "Online" : "In-Person"} · {formatCurrency(slot.fee)}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Sticky booking panel */}
        <aside
          id="booking-panel"
          className="flex flex-col gap-4 rounded-xl border border-outline bg-surface p-5 shadow-card lg:sticky lg:top-24 lg:col-span-4"
        >
          <div className="flex items-center justify-between border-b border-outline pb-3">
            <div>
              <span className="font-sans text-label-sm text-on-surface-variant">Consultation Fee</span>
              <div className="font-display text-headline-md tabular-nums text-deep-teal">
                {formatCurrency(selectedSlot?.fee ?? doctor.consultationFee)}
              </div>
            </div>
            <span className="rounded-full border border-outline bg-soft-mint px-3 py-1 font-sans text-label-sm text-deep-teal">
              SSLCommerz
            </span>
          </div>

          <div className="flex flex-col gap-1 text-sm">
            <span className="font-sans text-label-sm text-on-surface-variant">Doctor</span>
            <span className="font-sans font-medium text-on-surface">{doctor.name}</span>
          </div>
          <div className="flex flex-col gap-1 text-sm">
            <span className="font-sans text-label-sm text-on-surface-variant">Facility</span>
            <span className="font-sans font-medium text-on-surface">
              {effectiveFacilityId
                ? facilityQuery.data?.data.name ?? "Selected facility"
                : doctor.clinic}
            </span>
          </div>
          <div className="flex flex-col gap-1 text-sm">
            <span className="font-sans text-label-sm text-on-surface-variant">Selected slot</span>
            <span className="font-sans font-medium text-on-surface">
              {selectedSlot
                ? `${selectedSlot.localDate} · ${selectedSlot.start}–${selectedSlot.end}`
                : "No slot selected"}
            </span>
          </div>

          {bookingError ? (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {bookingError}
            </p>
          ) : null}

          <button
            type="button"
            onClick={handleBook}
            className="w-full rounded-full bg-deep-teal px-6 py-3.5 font-sans text-label-lg text-on-primary transition-colors hover:bg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            Book Appointment
          </button>

          <SaveDoctorButton
            doctorId={doctor.id}
            doctorName={doctor.name}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-outline bg-surface px-6 py-3 font-sans text-label-lg text-on-surface transition-colors hover:bg-surface-container disabled:cursor-not-allowed disabled:opacity-60"
          />

          {!user ? (
            <p className="font-sans text-body-sm text-on-surface-variant">
              You will be asked to{" "}
              <Link href="/login" className="text-deep-teal hover:underline">
                sign in
              </Link>{" "}
              before booking.
            </p>
          ) : null}
        </aside>
      </div>

      {/* Mobile sticky booking CTA */}
      <div className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-between gap-3 border-t border-outline bg-surface/95 px-4 py-3 backdrop-blur-md lg:hidden">
        <div>
          <div className="font-sans text-label-sm text-on-surface-variant">Consultation Fee</div>
          <div className="font-display text-title-lg tabular-nums text-deep-teal">
            {formatCurrency(selectedSlot?.fee ?? doctor.consultationFee)}
          </div>
        </div>
        <button
          type="button"
          onClick={handleBook}
          className="flex-1 rounded-full bg-deep-teal px-6 py-3 font-sans text-label-lg text-on-primary"
        >
          Book Appointment
        </button>
      </div>
    </div>
  );
}
