import Link from "next/link";
import { ArrowRight, BadgeCheck, CalendarClock, Star, Stethoscope } from "lucide-react";

import { isPreviewRecord } from "@/components/homepage/homepage-preview";
import { DoctorAvatar } from "@/components/public/doctor-avatar";
import type { PublicDoctor } from "@/lib/api/types";
import { formatLocalDate, formatSlotTime } from "@/lib/booking";
import { formatCurrency } from "@/lib/utils";

const MAX_FEATURED = 6;

/** আসন্ন slot-এর তারিখ/সময় Asia/Dhaka-তে — schedule না থাকলে null। */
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
  const localTime = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Dhaka",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
  return `${formatLocalDate(localDate, { weekday: true })} • ${formatSlotTime(localTime)}`;
}

/**
 * Featured specialists — API ordering অপরিবর্তিত, সর্বোচ্চ ৬ জন, সব available card দেখায়।
 * কম configured doctor থাকলে fabricated card যোগ করা হয় না।
 */
export function FeaturedSpecialists({ doctors }: { doctors: PublicDoctor[] }) {
  const visible = doctors.slice(0, MAX_FEATURED);

  return (
    <section id="featured-doctors" className="border-t border-outline bg-surface py-14 md:py-section-lg">
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-headline-lg-mobile text-on-surface md:text-headline-lg">
                Featured Specialists
              </h2>
              {visible.length > 0 ? (
                <span className="rounded-full bg-surface-container px-3 py-1 font-sans text-label-sm text-on-surface-variant">
                  {visible.length} {visible.length === 1 ? "Profile" : "Profiles"}
                </span>
              ) : null}
            </div>
            <p className="text-body-md text-on-surface-variant">
              Verified specialists with transparent BDT consultation fees.
            </p>
          </div>

          <Link
            href="/doctors"
            className="inline-flex items-center gap-2 rounded-full bg-deep-teal px-5 py-3 font-sans text-label-lg text-on-primary transition-colors hover:bg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <span>View All Doctors</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        {visible.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-outline bg-soft-mint px-6 py-12 text-center">
            <Stethoscope className="h-8 w-8 text-secondary-text" aria-hidden="true" />
            <h3 className="font-display text-title-lg text-on-surface">
              No featured specialists available right now
            </h3>
            <p className="max-w-md text-body-sm text-secondary-text">
              Browse the full directory to find approved, verified specialists.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 items-stretch gap-6 md:grid-cols-2 lg:grid-cols-3">
            {visible.map((doctor) => {
              const specialtyLine =
                typeof doctor.experienceYears === "number"
                  ? `${doctor.specialty} • ${doctor.experienceYears} yrs exp`
                  : doctor.specialty;
              const locationLine = [doctor.clinic, doctor.city].filter(Boolean).join(", ");

              return (
                <article
                  key={doctor.id}
                  className="group flex h-full flex-col justify-between overflow-hidden rounded-xl border border-outline bg-background transition-all duration-300 hover:-translate-y-1 hover:shadow-card motion-reduce:transform-none"
                >
                  <div>
                    <div className="relative h-72 overflow-hidden bg-surface-container">
                      <DoctorAvatar
                        name={doctor.name}
                        avatarUrl={doctor.avatarUrl}
                        sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw"
                        className="transition-transform duration-500 group-hover:scale-105 motion-reduce:transform-none"
                      />
                      {doctor.verifiedBadge ? (
                        <span className="absolute left-4 top-4 inline-flex items-center gap-1.5 rounded-full bg-surface/95 px-3 py-1 font-sans text-label-sm text-deep-teal shadow-soft backdrop-blur">
                          <BadgeCheck className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                          Verified
                        </span>
                      ) : null}
                      {typeof doctor.consultationFee === "number" ? (
                        <span className="absolute bottom-4 right-4 rounded-full bg-midnight-navy px-3 py-1 font-sans text-label-md tabular-nums text-mint-accent">
                          {formatCurrency(doctor.consultationFee)}
                        </span>
                      ) : null}
                    </div>

                    <div className="flex flex-col gap-1 p-6">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-sans text-label-md text-primary">{specialtyLine}</span>
                        {doctor.averageRating !== null ? (
                          <span className="inline-flex items-center gap-1 font-sans text-label-md tabular-nums text-on-surface">
                            <Star className="h-3.5 w-3.5 text-warning" aria-hidden="true" />
                            {doctor.averageRating.toFixed(1)} ({doctor.reviewCount})
                          </span>
                        ) : null}
                      </div>
                      <h3 className="font-display text-headline-md text-on-surface">{doctor.name}</h3>
                      {doctor.qualifications ? (
                        <p className="text-body-sm text-on-surface-variant">{doctor.qualifications}</p>
                      ) : null}
                      {locationLine ? (
                        <p className="pt-1 text-body-sm text-on-surface-variant">{locationLine}</p>
                      ) : null}
                      {/* প্রকৃত schedule থেকে আসা availability — অনুমান নয়। */}
                      {(() => {
                        const nextAvailable = formatNextAvailable(doctor.nextAvailableAt);
                        return nextAvailable ? (
                          <p className="inline-flex items-center gap-1.5 pt-1 font-sans text-label-md text-deep-teal">
                            <CalendarClock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            Next available: {nextAvailable}
                          </p>
                        ) : (
                          <p className="pt-1 font-sans text-label-md text-on-surface-variant">
                            No upcoming slots published
                          </p>
                        );
                      })()}
                    </div>
                  </div>

                  <div className="flex flex-col gap-2 px-6 pb-6">
                    <div className="grid grid-cols-2 gap-2">
                      {isPreviewRecord(doctor.id) ? (
                        // Preview fixture record — real booking/payment action নিষ্ক্রিয়।
                        <>
                          <span className="cursor-not-allowed rounded-full border border-outline bg-surface py-3 text-center font-sans text-label-md text-secondary-text opacity-60">
                            View Profile
                          </span>
                          <span className="cursor-not-allowed rounded-full bg-deep-teal py-3 text-center font-sans text-label-md text-on-primary opacity-60">
                            Book Appointment
                          </span>
                        </>
                      ) : (
                        <>
                          <Link
                            href={`/doctors/${doctor.id}`}
                            className="rounded-full border border-outline bg-surface py-3 text-center font-sans text-label-md text-on-surface transition-colors hover:bg-surface-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            View Profile
                          </Link>
                          <Link
                            href={`/doctors/${doctor.id}/book`}
                            className="rounded-full bg-deep-teal py-3 text-center font-sans text-label-md text-on-primary transition-colors hover:bg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                          >
                            Book Appointment
                          </Link>
                        </>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
