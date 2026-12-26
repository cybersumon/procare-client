"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  CalendarOff,
  Clock,
  Lock,
  MapPin,
  ShieldCheck,
  Stethoscope,
} from "lucide-react";

import { BookingProgress } from "@/components/booking/booking-progress";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { doctorsApi } from "@/lib/api/doctors";
import { facilitiesApi } from "@/lib/api/facilities";
import { usersApi } from "@/lib/api/users";
import { useAuth } from "@/lib/auth/session";
import {
  CHAMBER_FACILITY_KEY,
  formatLocalDate,
  formatLocalWeekday,
  formatSlotTime,
} from "@/lib/booking";
import { isOptimizableImage } from "@/lib/media";
import { formatCurrency } from "@/lib/utils";

export default function DoctorBookingPage() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user, isLoading: authLoading } = useAuth();
  const doctorId = params.id;

  const preselectedSlotId = searchParams.get("slotId");
  const preselectedFacilityId = searchParams.get("facilityId");
  // Follow-up booking reference — checkout পর্যন্ত বহন করি।
  const followUpOf = searchParams.get("followUpOf");

  const [selectedFacilityKey, setSelectedFacilityKey] = useState<string | null>(
    preselectedFacilityId ?? null,
  );
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(preselectedSlotId);
  // Consultation mode filter — একই দিনে online ও in-person দুটোই থাকলে আলাদা করে দেখার সুযোগ।
  const [modeFilter, setModeFilter] = useState<"all" | "online" | "in_person">("all");
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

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

  const facilitiesQuery = useQuery({
    queryKey: ["booking-facilities"],
    queryFn: () => facilitiesApi.list({ limit: 100 }),
  });

  const profileQuery = useQuery({
    queryKey: ["user-profile"],
    queryFn: () => usersApi.profile(),
    enabled: Boolean(user),
  });

  const slots = useMemo(() => slotsQuery.data?.data ?? [], [slotsQuery.data]);

  const facilityMap = useMemo(() => {
    const map = new Map<string, { name: string; address: string; city: string }>();
    for (const facility of facilitiesQuery.data?.data ?? []) {
      map.set(facility.id, {
        name: facility.name,
        address: facility.address,
        city: facility.city,
      });
    }
    return map;
  }, [facilitiesQuery.data]);

  const facilityKeyOf = (slotFacilityId: string | null) =>
    slotFacilityId ?? CHAMBER_FACILITY_KEY;

  // Slot-এ উপস্থিত facility গুলোই দেখাই — কোনো কাল্পনিক facility নয়।
  const facilityOptions = useMemo(() => {
    const keys = new Set<string>();
    for (const slot of slots) keys.add(facilityKeyOf(slot.facilityId));
    return Array.from(keys);
  }, [slots]);

  const effectiveFacilityKey = useMemo(() => {
    if (selectedFacilityKey && facilityOptions.includes(selectedFacilityKey)) {
      return selectedFacilityKey;
    }
    return facilityOptions[0] ?? null;
  }, [selectedFacilityKey, facilityOptions]);

  const facilitySlots = useMemo(
    () => slots.filter((slot) => facilityKeyOf(slot.facilityId) === effectiveFacilityKey),
    [slots, effectiveFacilityKey],
  );

  const dates = useMemo(() => {
    const unique = Array.from(new Set(facilitySlots.map((slot) => slot.localDate)));
    return unique.sort();
  }, [facilitySlots]);

  const effectiveDate = useMemo(() => {
    if (selectedDate && dates.includes(selectedDate)) return selectedDate;
    return dates[0] ?? null;
  }, [selectedDate, dates]);

  const dateSlots = useMemo(
    () =>
      facilitySlots.filter(
        (slot) =>
          slot.localDate === effectiveDate &&
          (modeFilter === "all" || slot.mode === modeFilter),
      ),
    [facilitySlots, effectiveDate, modeFilter],
  );

  // নির্বাচিত দিনে কোন mode আছে — না থাকলে filter দেখাই না।
  const availableModes = useMemo(() => {
    const modes = new Set<"online" | "in_person">();
    for (const slot of facilitySlots) {
      if (slot.localDate === effectiveDate) modes.add(slot.mode);
    }
    return modes;
  }, [facilitySlots, effectiveDate]);

  const selectedSlot = useMemo(
    () => slots.find((slot) => slot.slotId === selectedSlotId) ?? null,
    [slots, selectedSlotId],
  );

  const doctor = doctorQuery.data?.data;
  const facilityName = (key: string) =>
    key === CHAMBER_FACILITY_KEY
      ? doctor?.clinic ?? "Doctor's chamber"
      : facilityMap.get(key)?.name ?? "Selected facility";

  const handleFacilityChange = (key: string) => {
    setSelectedFacilityKey(key);
    setSelectedDate(null);
    setModeFilter("all");
    if (selectedSlot && facilityKeyOf(selectedSlot.facilityId) !== key) {
      setSelectedSlotId(null);
    }
  };

  const handleDateChange = (date: string) => {
    setSelectedDate(date);
    setModeFilter("all");
    if (selectedSlot && selectedSlot.localDate !== date) {
      setSelectedSlotId(null);
    }
  };

  // Mode filter বদলালে অদৃশ্য হয়ে যাওয়া নির্বাচিত slot clear করি — নাহলে summary-তে ভুল slot থেকে যায়।
  const handleModeFilterChange = (next: "all" | "online" | "in_person") => {
    setModeFilter(next);
    if (selectedSlot && next !== "all" && selectedSlot.mode !== next) {
      setSelectedSlotId(null);
    }
  };

  const handleContinue = () => {
    setFormError(null);
    setReasonError(null);

    if (!user) {
      const next = `${window.location.pathname}${window.location.search}`;
      router.push(`/login?next=${encodeURIComponent(next)}`);
      return;
    }
    if (user.role === "admin") {
      setFormError("Admin accounts cannot book appointments. Please use a patient account.");
      return;
    }
    if (!selectedSlot) {
      setFormError("Please select an available date and time slot.");
      return;
    }
    if (reason.trim().length < 3) {
      setReasonError("Please describe your concern in at least 3 characters.");
      return;
    }

    const query = new URLSearchParams({
      doctorId,
      slotId: selectedSlot.slotId,
      reason: reason.trim(),
    });
    if (selectedSlot.facilityId) query.set("facilityId", selectedSlot.facilityId);
    if (followUpOf) query.set("followUpOf", followUpOf);
    router.push(`/booking/checkout?${query.toString()}`);
  };

  if (doctorQuery.isLoading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 md:px-6">
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  if (doctorQuery.isError || !doctor) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 md:px-6">
        <ErrorState
          message={getApiErrorMessage(doctorQuery.error)}
          onRetry={() => void doctorQuery.refetch()}
        />
      </div>
    );
  }

  const patientName = profileQuery.data?.data.name ?? user?.name ?? "";
  const patientPhone = profileQuery.data?.data.phone ?? "";
  const selectedFacilityInfo =
    effectiveFacilityKey && effectiveFacilityKey !== CHAMBER_FACILITY_KEY
      ? facilityMap.get(effectiveFacilityKey)
      : null;

  return (
    <div className="mx-auto max-w-7xl px-4 pb-28 pt-6 md:px-6 md:py-10 lg:pb-10">
      {/* Mobile header */}
      <div className="mb-4 flex items-center justify-between rounded-full border border-outline bg-surface px-4 py-2 shadow-soft lg:hidden">
        <Link
          href={`/doctors/${doctorId}`}
          className="inline-flex items-center gap-1.5 font-sans text-label-md text-on-surface"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back
        </Link>
        <span className="font-display text-title-md text-on-surface">Book Appointment</span>
        <span className="font-sans text-label-md tabular-nums text-deep-teal">
          {formatCurrency(selectedSlot?.fee ?? doctor.consultationFee)}
        </span>
      </div>

      {/* Desktop header */}
      <div className="mb-6 hidden items-center justify-between gap-4 lg:flex">
        <div className="flex flex-col gap-1">
          <span className="font-sans text-label-md uppercase tracking-wider text-primary">
            Appointment Scheduling
          </span>
          <h1 className="font-display text-headline-lg text-on-surface">Book your consultation</h1>
        </div>
        <div className="flex items-center gap-4">
          <BookingProgress currentStep={2} />
          <Link
            href={`/doctors/${doctorId}`}
            className="inline-flex items-center gap-1.5 rounded-full border border-outline bg-surface px-4 py-2 font-sans text-label-lg text-on-surface transition-colors hover:bg-surface-container"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Doctor
          </Link>
        </div>
      </div>

      {/* Auth required banner */}
      {!authLoading && !user ? (
        <div className="mb-6 flex flex-col items-start justify-between gap-3 rounded-lg border border-mint-accent bg-soft-mint p-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <Lock className="mt-0.5 h-5 w-5 shrink-0 text-deep-teal" aria-hidden="true" />
            <div className="flex flex-col gap-1">
              <span className="font-sans text-label-lg text-deep-teal">
                Sign in required to confirm booking
              </span>
              <span className="font-sans text-body-sm text-on-surface-variant">
                Your selected doctor, facility and time slot will be preserved while you sign in.
              </span>
            </div>
          </div>
          <Link
            href={`/login?next=${encodeURIComponent(`/doctors/${doctorId}/book`)}`}
            className="shrink-0 rounded-full bg-deep-teal px-6 py-2.5 font-sans text-label-lg text-on-primary transition-colors hover:bg-primary"
          >
            Sign In &amp; Continue
          </Link>
        </div>
      ) : null}

      {/* Follow-up booking banner */}
      {followUpOf ? (
        <div className="mb-6 flex items-start gap-3 rounded-lg border border-mint-accent bg-soft-mint p-4">
          <CalendarOff className="mt-0.5 h-5 w-5 shrink-0 text-deep-teal" aria-hidden="true" />
          <div className="flex flex-col gap-1">
            <span className="font-sans text-label-lg text-deep-teal">Follow-up booking</span>
            <span className="font-sans text-body-sm text-on-surface-variant">
              You are booking a follow-up with the same doctor. Choose a new available slot below;
              the original visit stays linked to this appointment.
            </span>
          </div>
        </div>
      ) : null}

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-8">
        {/* Left column */}
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-8">
          {/* Compact doctor summary (mobile) */}
          <div className="flex items-center gap-4 rounded-xl border border-outline bg-surface p-4 lg:hidden">
            {isOptimizableImage(doctor.avatarUrl) ? (
              <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-surface-container">
                <Image
                  src={doctor.avatarUrl}
                  alt={doctor.name}
                  fill
                  sizes="56px"
                  className="object-cover object-top"
                />
              </span>
            ) : (
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-surface-container text-primary">
                <Stethoscope className="h-6 w-6" aria-hidden="true" />
              </span>
            )}
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="truncate font-display text-title-md text-on-surface">
                {doctor.name}
              </span>
              <span className="truncate font-sans text-body-sm text-on-surface-variant">
                {doctor.specialty} • {doctor.clinic}
              </span>
            </div>
          </div>

          {/* Step 1: Facility */}
          <section className="flex flex-col gap-4 rounded-xl border border-outline bg-surface p-5 shadow-soft sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-soft-mint font-sans text-label-md tabular-nums text-deep-teal">
                  1
                </span>
                <h2 className="font-display text-title-lg text-on-surface">
                  Select Affiliated Facility
                </h2>
              </div>
              <span className="font-sans text-label-md text-primary">
                {facilityOptions.length} {facilityOptions.length === 1 ? "Location" : "Locations"}{" "}
                Available
              </span>
            </div>

            {slotsQuery.isLoading ? (
              <Skeleton className="h-24 w-full" />
            ) : slotsQuery.isError ? (
              <ErrorState
                message={getApiErrorMessage(slotsQuery.error)}
                onRetry={() => void slotsQuery.refetch()}
              />
            ) : facilityOptions.length === 0 ? (
              <EmptyState
                title="No available slots"
                description="This specialist has no upcoming available slots right now."
              />
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {facilityOptions.map((key) => {
                  const active = key === effectiveFacilityKey;
                  const info =
                    key === CHAMBER_FACILITY_KEY ? null : facilityMap.get(key);
                  const name =
                    key === CHAMBER_FACILITY_KEY
                      ? doctor.clinic
                      : info?.name ?? "Selected facility";
                  const address =
                    key === CHAMBER_FACILITY_KEY
                      ? doctor.city
                      : [info?.address, info?.city].filter(Boolean).join(", ");
                  const fee = slots.find((slot) => facilityKeyOf(slot.facilityId) === key)?.fee;
                  return (
                    <label
                      key={key}
                      className={`flex cursor-pointer flex-col gap-1 rounded-lg border-2 p-4 transition-colors ${
                        active
                          ? "border-deep-teal bg-soft-mint/60"
                          : "border-outline bg-background hover:border-primary"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-title-md text-on-surface">{name}</span>
                        <input
                          type="radio"
                          name="facility"
                          checked={active}
                          onChange={() => handleFacilityChange(key)}
                          className="accent-deep-teal"
                        />
                      </div>
                      {address ? (
                        <span className="font-sans text-body-sm text-on-surface-variant">
                          {address}
                        </span>
                      ) : null}
                      {typeof fee === "number" ? (
                        <span className="pt-1 font-sans text-label-md tabular-nums text-deep-teal">
                          Chamber Fee: {formatCurrency(fee)}
                        </span>
                      ) : null}
                    </label>
                  );
                })}
              </div>
            )}
          </section>

          {/* Step 2: Date & Time */}
          <section className="flex flex-col gap-4 rounded-xl border border-outline bg-surface p-5 shadow-soft sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-soft-mint font-sans text-label-md tabular-nums text-deep-teal">
                  2
                </span>
                <h2 className="font-display text-title-lg text-on-surface">
                  Choose Date &amp; Time Slot
                </h2>
              </div>
              <span className="font-sans text-body-sm text-on-surface-variant">
                Bangladesh Standard Time (BST)
              </span>
            </div>

            {slotsQuery.isLoading ? (
              <Skeleton className="h-32 w-full" />
            ) : dates.length === 0 ? (
              <div className="flex flex-col items-center gap-2 rounded-lg border border-outline bg-background p-8 text-center">
                <CalendarOff className="h-8 w-8 text-on-surface-variant" aria-hidden="true" />
                <span className="font-display text-title-md text-on-surface">
                  No slots available on this date
                </span>
                <span className="font-sans text-body-sm text-on-surface-variant">
                  Try another facility or check back later for new schedules.
                </span>
              </div>
            ) : (
              <>
                <div className="flex gap-2 overflow-x-auto pb-1 sm:grid sm:grid-cols-5 sm:overflow-visible">
                  {dates.map((date) => {
                    const active = date === effectiveDate;
                    const count = facilitySlots.filter((slot) => slot.localDate === date).length;
                    return (
                      <button
                        key={date}
                        type="button"
                        onClick={() => handleDateChange(date)}
                        aria-pressed={active}
                        className={`flex min-w-23 shrink-0 flex-col items-center gap-1 rounded-lg border p-3 transition-colors ${
                          active
                            ? "border-2 border-deep-teal bg-soft-mint/60"
                            : "border-outline bg-background hover:border-primary"
                        }`}
                      >
                        <span
                          className={`font-sans text-label-md ${
                            active ? "text-deep-teal" : "text-on-surface-variant"
                          }`}
                        >
                          {formatLocalWeekday(date)}
                        </span>
                        <span className="font-display text-title-md tabular-nums text-on-surface">
                          {formatLocalDate(date)}
                        </span>
                        <span
                          className={`font-sans text-body-sm tabular-nums ${
                            active ? "text-deep-teal" : "text-on-surface-variant"
                          }`}
                        >
                          {count} {count === 1 ? "slot" : "slots"}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* একই দিনে দুই mode থাকলে filter দেখাই */}
                {availableModes.size > 1 ? (
                  <div
                    role="group"
                    aria-label="Filter slots by consultation mode"
                    className="flex flex-wrap gap-2 pt-1"
                  >
                    {(
                      [
                        { key: "all", label: "All modes" },
                        { key: "online", label: "Online" },
                        { key: "in_person", label: "In-person" },
                      ] as const
                    ).map((option) => {
                      const active = modeFilter === option.key;
                      return (
                        <button
                          key={option.key}
                          type="button"
                          onClick={() => handleModeFilterChange(option.key)}
                          aria-pressed={active}
                          className={`rounded-full border px-3.5 py-1.5 font-sans text-label-md transition-colors ${
                            active
                              ? "border-deep-teal bg-soft-mint text-deep-teal"
                              : "border-outline bg-background text-on-surface-variant hover:border-primary"
                          }`}
                        >
                          {option.label}
                        </button>
                      );
                    })}
                  </div>
                ) : null}

                {dateSlots.length === 0 ? (
                  <p className="rounded-lg border border-outline bg-background px-4 py-3 font-sans text-body-sm text-on-surface-variant">
                    No {modeFilter === "online" ? "online" : "in-person"} slots on this date.
                    Choose another mode or date.
                  </p>
                ) : null}

                <div className="grid grid-cols-2 gap-2 pt-1 sm:grid-cols-4">
                  {dateSlots.map((slot) => {
                    const active = slot.slotId === selectedSlotId;
                    return (
                      <button
                        key={slot.slotId}
                        type="button"
                        onClick={() => setSelectedSlotId(slot.slotId)}
                        aria-pressed={active}
                        className={`flex flex-col items-center gap-0.5 rounded-md border px-3 py-2.5 font-sans transition-colors ${
                          active
                            ? "border-2 border-deep-teal bg-deep-teal text-on-primary"
                            : "border-outline bg-background text-on-surface hover:border-primary"
                        }`}
                      >
                        <span className="text-label-lg tabular-nums">
                          {formatSlotTime(slot.start)}
                        </span>
                        {/* Consultation mode — online না in-person তা আগেই স্পষ্ট করি */}
                        <span
                          className={`text-body-sm ${
                            active ? "text-mint-accent" : "text-on-surface-variant"
                          }`}
                        >
                          {slot.mode === "online" ? "Online" : "In-person"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </section>

          {/* Step 3: Patient Details */}
          <section className="flex flex-col gap-4 rounded-xl border border-outline bg-surface p-5 shadow-soft sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-soft-mint font-sans text-label-md tabular-nums text-deep-teal">
                  3
                </span>
                <h2 className="font-display text-title-lg text-on-surface">Patient Details</h2>
              </div>
              <span className="font-sans text-body-sm text-on-surface-variant">
                Pre-filled from your patient profile
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="pt-name"
                  className="font-sans text-label-lg text-on-surface"
                >
                  Patient full name
                </label>
                <input
                  id="pt-name"
                  type="text"
                  value={patientName}
                  readOnly
                  className="w-full rounded-md border border-outline bg-background px-4 py-2.5 font-sans text-body-md text-on-surface"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="pt-phone"
                  className="font-sans text-label-lg text-on-surface"
                >
                  Contact phone
                </label>
                <input
                  id="pt-phone"
                  type="tel"
                  value={patientPhone || "Not added in profile"}
                  readOnly
                  className="w-full rounded-md border border-outline bg-background px-4 py-2.5 font-sans text-body-md tabular-nums text-on-surface"
                />
              </div>
              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <label
                  htmlFor="pt-reason"
                  className="font-sans text-label-lg text-on-surface"
                >
                  Reason for visit / symptoms (optional)
                </label>
                <textarea
                  id="pt-reason"
                  rows={2}
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  placeholder="Briefly describe symptoms or bring prior reports"
                  aria-invalid={Boolean(reasonError)}
                  className="w-full rounded-md border border-outline bg-background px-4 py-2.5 font-sans text-body-md text-on-surface focus:outline-none focus:ring-2 focus:ring-primary aria-invalid:border-error"
                />
                {reasonError ? (
                  <p role="alert" className="font-sans text-body-sm text-error">
                    {reasonError}
                  </p>
                ) : null}
              </div>
            </div>
          </section>
        </div>

        {/* Right column: sticky summary */}
        <aside className="flex flex-col gap-4 rounded-xl border border-outline bg-surface p-5 shadow-soft lg:sticky lg:top-24 lg:col-span-4 sm:p-6">
          <span className="font-sans text-label-md uppercase tracking-wider text-primary">
            Booking Summary
          </span>

          <div className="flex items-center gap-4 border-b border-outline pb-4">
            {isOptimizableImage(doctor.avatarUrl) ? (
              <span className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-surface-container">
                <Image
                  src={doctor.avatarUrl}
                  alt={doctor.name}
                  fill
                  sizes="64px"
                  className="object-cover object-top"
                />
              </span>
            ) : (
              <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-surface-container text-primary">
                <Stethoscope className="h-7 w-7" aria-hidden="true" />
              </span>
            )}
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="truncate font-display text-title-md text-on-surface">
                {doctor.name}
              </span>
              <span className="truncate font-sans text-body-sm text-on-surface-variant">
                {doctor.specialty}
              </span>
              {doctor.verifiedBadge ? (
                <span className="inline-flex items-center gap-1 font-sans text-label-md text-deep-teal">
                  <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  BM&amp;DC Verified
                </span>
              ) : null}
            </div>
          </div>

          <div className="flex flex-col gap-3 border-b border-outline pb-4">
            <div className="flex items-center justify-between gap-3">
              <span className="font-sans text-body-sm text-on-surface-variant">Facility</span>
              <span className="text-right font-sans text-label-lg text-on-surface">
                {effectiveFacilityKey ? facilityName(effectiveFacilityKey) : "—"}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="font-sans text-body-sm text-on-surface-variant">Date &amp; Time</span>
              <span className="text-right font-sans text-label-lg tabular-nums text-on-surface">
                {selectedSlot
                  ? `${formatLocalDate(selectedSlot.localDate)} • ${formatSlotTime(selectedSlot.start)}`
                  : "Select a slot"}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="font-sans text-body-sm text-on-surface-variant">Consultation Mode</span>
              <span className="text-right font-sans text-label-lg text-on-surface">
                {selectedSlot
                  ? selectedSlot.mode === "online"
                    ? "Online video consultation"
                    : "In-person visit"
                  : "—"}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="font-sans text-body-sm text-on-surface-variant">Patient</span>
              <span className="text-right font-sans text-label-lg text-on-surface">
                {patientName || "—"}
              </span>
            </div>
            {selectedFacilityInfo ? (
              <div className="flex items-start justify-between gap-3">
                <span className="font-sans text-body-sm text-on-surface-variant">Address</span>
                <span className="inline-flex items-start gap-1 text-right font-sans text-body-sm text-on-surface">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {selectedFacilityInfo.address}, {selectedFacilityInfo.city}
                </span>
              </div>
            ) : null}
          </div>

          <div className="flex items-center justify-between">
            <span className="font-display text-title-md text-on-surface">Consultation Fee</span>
            <span className="font-display text-headline-md tabular-nums text-deep-teal">
              {formatCurrency(selectedSlot?.fee ?? doctor.consultationFee)}
            </span>
          </div>

          {formError ? (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 font-sans text-body-sm text-red-700">
              {formError}
            </p>
          ) : null}

          <button
            type="button"
            onClick={handleContinue}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-deep-teal px-6 py-3.5 font-sans text-label-lg text-on-primary shadow-soft transition-colors hover:bg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <span>Continue to Review</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>

          <div className="flex items-center justify-center gap-1.5 text-on-surface-variant">
            <ShieldCheck className="h-4 w-4 text-deep-teal" aria-hidden="true" />
            <span className="font-sans text-body-sm">
              Slot held for 10 minutes during checkout
            </span>
          </div>
          <div className="flex items-center justify-center gap-1.5 text-on-surface-variant">
            <Clock className="h-4 w-4 text-deep-teal" aria-hidden="true" />
            <span className="font-sans text-body-sm">Times shown in Asia/Dhaka (BST)</span>
          </div>
        </aside>
      </div>

      {/* Mobile sticky CTA */}
      <div className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-between gap-3 border-t border-outline bg-surface/95 px-4 py-3 backdrop-blur-md lg:hidden">
        <div className="flex flex-col">
          <span className="font-sans text-body-sm text-on-surface-variant">Total Fee</span>
          <span className="font-display text-title-lg tabular-nums text-deep-teal">
            {formatCurrency(selectedSlot?.fee ?? doctor.consultationFee)}
          </span>
        </div>
        <button
          type="button"
          onClick={handleContinue}
          className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-deep-teal px-6 py-3 font-sans text-label-lg text-on-primary"
        >
          <span>Continue to Review</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
