import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Building2, MapPin } from "lucide-react";

import { isPreviewRecord } from "@/components/homepage/homepage-preview";
import type { Facility } from "@/lib/api/types";
import { getFacilityTypeLabel, isOptimizableImage } from "@/lib/media";

const MAX_FEATURED = 6;

function FacilityImage({ facility }: { facility: Facility }) {
  // Exterior imageUrl অগ্রাধিকার পায়; না থাকলে logoUrl; দুটোই না থাকলে icon fallback।
  const src = isOptimizableImage(facility.imageUrl)
    ? facility.imageUrl
    : isOptimizableImage(facility.logoUrl)
      ? facility.logoUrl
      : null;
  if (src) {
    return (
      <Image
        src={src}
        alt={facility.name}
        fill
        sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw"
        className="object-cover"
      />
    );
  }
  return (
    <div className="flex h-full w-full items-center justify-center bg-navy-elevated text-mint-accent">
      <Building2 className="h-12 w-12" aria-hidden="true" />
    </div>
  );
}

/**
 * Featured facilities — admin-defined order, সর্বোচ্চ ৬টি active facility।
 * শুধু supported public fields দেখায়; fabricated address/service নেই।
 */
export function FeaturedFacilities({ facilities }: { facilities: Facility[] }) {
  const visible = facilities.slice(0, MAX_FEATURED);

  return (
    <section id="featured-facilities" className="bg-background py-14 md:py-section-lg">
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h2 className="font-display text-headline-lg-mobile text-on-surface md:text-headline-lg">
              Accredited Facilities
            </h2>
            <p className="text-body-md text-on-surface-variant">
              Clinics and diagnostic centers across Bangladesh.
            </p>
          </div>
          <Link
            href="/facilities"
            className="inline-flex items-center gap-2 rounded-full border border-outline bg-surface px-5 py-3 font-sans text-label-lg text-on-surface transition-colors hover:bg-surface-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span>View All Facilities</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        {visible.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-outline bg-surface px-6 py-12 text-center">
            <Building2 className="h-8 w-8 text-secondary-text" aria-hidden="true" />
            <h3 className="font-display text-title-lg text-on-surface">
              No featured facilities available right now
            </h3>
            <p className="max-w-md text-body-sm text-secondary-text">
              Browse the full directory to find active clinics and diagnostic centers.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {visible.map((facility) => {
              const preview = isPreviewRecord(facility.id);
              const cardClass =
                "group relative flex min-h-72 flex-col justify-end overflow-hidden rounded-xl border border-outline bg-midnight-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2";
              const content = (
                <>
                  <div className="absolute inset-0">
                    <FacilityImage facility={facility} />
                    <div className="absolute inset-0 bg-linear-to-t from-midnight-navy via-midnight-navy/70 to-transparent" />
                  </div>

                  <div className="relative z-10 flex items-end justify-between gap-4 p-6">
                    <div className="flex flex-col gap-1">
                      <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-mint-accent px-3 py-1 font-sans text-label-sm text-midnight-navy">
                        {getFacilityTypeLabel(facility.type)}
                      </span>
                      <h3 className="font-display text-title-lg text-on-navy">{facility.name}</h3>
                      <p className="flex items-center gap-1.5 text-body-sm text-navy-muted">
                        <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                        {facility.city}
                      </p>
                    </div>
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-mint-accent text-midnight-navy transition-colors group-hover:bg-surface">
                      <ArrowUpRight className="h-5 w-5" aria-hidden="true" />
                    </span>
                  </div>
                </>
              );

              // Preview fixture record — real facility route-এ নেভিগেশন নিষ্ক্রিয়।
              return preview ? (
                <div key={facility.id} className={cardClass} aria-disabled="true">
                  {content}
                </div>
              ) : (
                <Link key={facility.id} href={`/facilities/${facility.id}`} className={cardClass}>
                  {content}
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
