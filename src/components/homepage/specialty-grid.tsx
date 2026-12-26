import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Baby,
  Bone,
  Brain,
  Ear,
  Eye,
  HeartHandshake,
  HeartPulse,
  Sparkles,
  Stethoscope,
} from "lucide-react";

import type { HomepageSpecialty } from "@/lib/api/homepage";

/** Reliable specialty → icon mapping; অজানা specialty-তে generic medical icon। */
function getSpecialtyIcon(specialty: string) {
  const key = specialty.toLowerCase();
  if (key.includes("cardio")) return HeartPulse;
  if (key.includes("neuro")) return Brain;
  if (key.includes("derma")) return Sparkles;
  if (key.includes("ortho")) return Bone;
  if (key.includes("pediat")) return Baby;
  if (key.includes("gynec") || key.includes("obstet")) return HeartHandshake;
  if (key.includes("ent") || key.includes("otolaryng")) return Ear;
  if (key.includes("ophthal") || key.includes("eye")) return Eye;
  if (key.includes("gastro")) return Activity;
  if (key.includes("medicine") || key.includes("general")) return Stethoscope;
  return Stethoscope;
}

/**
 * Medical specialties — actual API specialties ও doctor counts দেখায়।
 * প্রতিটি card existing doctor directory-তে supported specialty filter সহ যায়।
 */
export function SpecialtyGrid({ specialties }: { specialties: HomepageSpecialty[] }) {
  if (specialties.length === 0) {
    return (
      <section id="specialties" className="border-y border-outline bg-surface py-14 md:py-section-lg">
        <div className="mx-auto max-w-7xl px-4 md:px-6">
          <h2 className="font-display text-headline-lg-mobile text-on-surface md:text-headline-lg">
            Medical specialties
          </h2>
          <p className="mt-3 max-w-xl text-body-md text-on-surface-variant">
            Specialty listings will appear here once verified specialists are available.
          </p>
        </div>
      </section>
    );
  }

  return (
    <section id="specialties" className="border-y border-outline bg-surface py-14 md:py-section-lg">
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
          <div className="flex flex-col gap-4 lg:col-span-4">
            <h2 className="font-display text-headline-lg-mobile text-balance text-on-surface md:text-headline-lg">
              Care across {specialties.length} core {specialties.length === 1 ? "specialty" : "specialties"}.
            </h2>
            <p className="text-body-md text-on-surface-variant">
              Select a clinical department to filter verified specialists and view open chamber slots.
            </p>
            <Link
              href="/doctors"
              className="inline-flex items-center gap-2 text-deep-teal transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="font-sans text-label-lg">Explore all specialists</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="flex flex-wrap gap-2 lg:col-span-8">
            {specialties.map((item) => {
              const Icon = getSpecialtyIcon(item.specialty);
              return (
                <Link
                  key={item.specialty}
                  href={`/doctors?specialty=${encodeURIComponent(item.specialty)}`}
                  className="inline-flex items-center gap-3 rounded-full border border-outline bg-background px-6 py-3.5 transition-colors hover:border-primary hover:bg-soft-mint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-surface text-primary">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="font-display text-title-md text-on-surface">{item.specialty}</span>
                  <span className="font-sans text-label-sm tabular-nums text-secondary-text">
                    {item.doctorCount}
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
