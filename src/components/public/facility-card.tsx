import Image from "next/image";
import Link from "next/link";
import { Building2, MapPin } from "lucide-react";

import type { Facility } from "@/lib/api/types";
import { getFacilityTypeLabel, isOptimizableImage } from "@/lib/media";

/** Public facility card — Stitch directory design; real API fields only। */
export function FacilityCard({ facility }: { facility: Facility }) {
  const imageSrc = isOptimizableImage(facility.imageUrl)
    ? facility.imageUrl
    : isOptimizableImage(facility.logoUrl)
      ? facility.logoUrl
      : null;

  return (
    <article className="flex h-full flex-col overflow-hidden rounded-xl border border-outline bg-surface shadow-soft transition-shadow hover:shadow-card">
      <div className="relative h-48 bg-surface-container">
        {imageSrc ? (
          <Image
            src={imageSrc}
            alt={facility.name}
            fill
            sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
            className="object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-navy-elevated text-mint-accent">
            <Building2 className="h-12 w-12" aria-hidden="true" />
          </div>
        )}
        <span className="absolute bottom-3 left-3 rounded-full bg-midnight-navy/90 px-3 py-1 font-sans text-label-sm text-mint-accent">
          {getFacilityTypeLabel(facility.type)}
        </span>
      </div>

      <div className="flex flex-1 flex-col gap-2 p-5">
        <span className="inline-flex items-center gap-1 font-sans text-label-sm text-primary">
          <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
          {facility.city}
        </span>
        <h3 className="font-display text-title-lg text-on-surface">{facility.name}</h3>
        <p className="line-clamp-2 font-sans text-body-sm text-on-surface-variant">
          {facility.description ?? facility.address}
        </p>
        <div className="mt-auto flex items-center justify-between gap-2 border-t border-outline pt-3">
          <span className="font-sans text-label-sm text-on-surface-variant">
            {facility.address}
          </span>
          <Link
            href={`/facilities/${facility.id}`}
            className="shrink-0 rounded-full bg-deep-teal px-4 py-2 font-sans text-label-md text-on-primary transition-colors hover:bg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            View Facility
          </Link>
        </div>
      </div>
    </article>
  );
}
