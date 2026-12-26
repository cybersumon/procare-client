import Link from "next/link";
import { BadgeCheck, CalendarClock, MapPin, Star, Video } from "lucide-react";

import { InstantConsultButton } from "@/components/clinical/instant-consult-button";
import { DoctorAvatar } from "@/components/public/doctor-avatar";
import { SaveDoctorButton } from "@/components/public/save-doctor-button";
import type { PublicDoctor } from "@/lib/api/types";
import { formatLocalDate, formatSlotTime } from "@/lib/booking";
import { formatCurrency } from "@/lib/utils";

/** আসন্ন slot-এর তারিখ/সময় Asia/Dhaka-তে দেখাই — schedule না থাকলে null। */
function formatNextAvailable(nextAvailableAt?: string | null): string | null {
  if (!nextAvailableAt) return null;
  const date = new Date(nextAvailableAt);
  if (Number.isNaN(date.getTime())) return null;
  const localDate = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
  // Dhaka local time "HH:MM" — formatSlotTime 12-hour রূপে দেখায়।
  const localTime = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Dhaka",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
  return `${formatLocalDate(localDate, { weekday: true })} • ${formatSlotTime(localTime)}`;
}

/** Public doctor card — Stitch directory design; real API fields only। */
export function DoctorCard({ doctor }: { doctor: PublicDoctor }) {
  const specialtyLine =
    typeof doctor.experienceYears === "number"
      ? `${doctor.specialty} • ${doctor.experienceYears} yrs exp`
      : doctor.specialty;
  const locationLine = [doctor.clinic, doctor.city].filter(Boolean).join(", ");
  const nextAvailable = formatNextAvailable(doctor.nextAvailableAt);
  const modes = doctor.availableModes ?? [];

  return (
    <article className="group flex h-full flex-col justify-between overflow-hidden rounded-xl border border-outline bg-surface shadow-soft transition-shadow hover:shadow-card">
      <div>
        <div className="relative h-56 overflow-hidden bg-surface-container sm:h-60">
          <DoctorAvatar
            name={doctor.name}
            avatarUrl={doctor.avatarUrl}
            sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
            className="transition-transform duration-300 group-hover:scale-105 motion-reduce:transform-none"
          />
          {doctor.verifiedBadge ? (
            <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-surface/95 px-2.5 py-1 font-sans text-label-sm text-deep-teal shadow-soft backdrop-blur">
              <BadgeCheck className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              Verified
            </span>
          ) : null}
          <span className="absolute bottom-3 right-3 rounded-full bg-midnight-navy px-3 py-1 font-sans text-label-md tabular-nums text-mint-accent">
            {formatCurrency(doctor.consultationFee)}
          </span>
        </div>

        <div className="flex flex-col gap-1.5 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-sans text-label-md text-primary">{specialtyLine}</span>
            {doctor.averageRating !== null ? (
              <span className="inline-flex items-center gap-1 font-sans text-label-sm tabular-nums text-on-surface">
                <Star className="h-3.5 w-3.5 text-warning" aria-hidden="true" />
                {doctor.averageRating.toFixed(1)} ({doctor.reviewCount})
              </span>
            ) : null}
          </div>
          <h3 className="font-display text-title-lg text-on-surface">{doctor.name}</h3>
          {doctor.qualifications ? (
            <p className="font-sans text-body-sm text-on-surface-variant">{doctor.qualifications}</p>
          ) : null}
          {locationLine ? (
            <p className="inline-flex items-center gap-1 font-sans text-body-sm text-on-surface-variant">
              <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {locationLine}
            </p>
          ) : null}

          {/* প্রকৃত schedule থেকে আসা availability — কোনো অনুমান নয়। */}
          {nextAvailable ? (
            <p className="mt-1 inline-flex items-center gap-1.5 font-sans text-label-md text-deep-teal">
              <CalendarClock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Next available: {nextAvailable}
            </p>
          ) : (
            <p className="mt-1 font-sans text-label-md text-on-surface-variant">
              No upcoming slots published
            </p>
          )}

          {modes.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              {modes.includes("online") ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-soft-mint px-2.5 py-1 font-sans text-label-sm text-deep-teal">
                  <Video className="h-3 w-3" aria-hidden="true" />
                  Online
                </span>
              ) : null}
              {modes.includes("in_person") ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-surface-container px-2.5 py-1 font-sans text-label-sm text-on-surface-variant">
                  <MapPin className="h-3 w-3" aria-hidden="true" />
                  In-person
                </span>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>

      <div className="flex flex-col gap-3 px-5 pb-5">
        {/* Instant consultation — কেবল verified accepting doctor-এ দেখায়। */}
        <InstantConsultButton doctorId={doctor.id} doctorName={doctor.name} />
        <div className="grid grid-cols-2 gap-2">
          <Link
            href={`/doctors/${doctor.id}`}
            className="rounded-full border border-outline py-2.5 text-center font-sans text-label-md text-on-surface transition-colors hover:bg-surface-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            View Profile
          </Link>
          <Link
            href={`/doctors/${doctor.id}/book`}
            className="rounded-full bg-deep-teal py-2.5 text-center font-sans text-label-md text-on-primary transition-colors hover:bg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            Book Appointment
          </Link>
        </div>
        <SaveDoctorButton
          doctorId={doctor.id}
          doctorName={doctor.name}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-outline bg-surface py-2 font-sans text-label-md text-on-surface transition-colors hover:bg-surface-container disabled:cursor-not-allowed disabled:opacity-60"
        />
      </div>
    </article>
  );
}
