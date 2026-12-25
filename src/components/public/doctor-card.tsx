import Image from "next/image";
import Link from "next/link";
import { BadgeCheck, MapPin, Star, Stethoscope } from "lucide-react";

import { SaveDoctorButton } from "@/components/public/save-doctor-button";
import type { PublicDoctor } from "@/lib/api/types";
import { isOptimizableImage } from "@/lib/media";
import { formatCurrency } from "@/lib/utils";

/** Public doctor card — Stitch directory design; real API fields only। */
export function DoctorCard({ doctor }: { doctor: PublicDoctor }) {
  const specialtyLine =
    typeof doctor.experienceYears === "number"
      ? `${doctor.specialty} • ${doctor.experienceYears} yrs exp`
      : doctor.specialty;
  const locationLine = [doctor.clinic, doctor.city].filter(Boolean).join(", ");

  return (
    <article className="group flex h-full flex-col justify-between overflow-hidden rounded-xl border border-outline bg-surface shadow-soft transition-shadow hover:shadow-card">
      <div>
        <div className="relative h-56 overflow-hidden bg-surface-container sm:h-60">
          {isOptimizableImage(doctor.avatarUrl) ? (
            <Image
              src={doctor.avatarUrl}
              alt={doctor.name}
              fill
              sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
              className="object-cover object-top transition-transform duration-300 group-hover:scale-105 motion-reduce:transform-none"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-primary">
              <Stethoscope className="h-12 w-12" aria-hidden="true" />
            </div>
          )}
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
        </div>
      </div>

      <div className="flex flex-col gap-3 px-5 pb-5">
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
