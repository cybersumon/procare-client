"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  BadgeCheck,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Star,
  Stethoscope,
  UserRound,
} from "lucide-react";

import { isPreviewRecord } from "@/components/homepage/homepage-preview";
import type { PublicDoctor } from "@/lib/api/types";
import { isOptimizableImage } from "@/lib/media";
import { formatCurrency } from "@/lib/utils";

const AUTOPLAY_MS = 7000;
const MAX_HERO_DOCTORS = 5;
const SWIPE_THRESHOLD = 40;

function DoctorPortrait({ doctor, priority }: { doctor: PublicDoctor; priority: boolean }) {
  if (isOptimizableImage(doctor.avatarUrl)) {
    return (
      // Portrait পুরো frame জুড়ে থাকে (কোনো blank strip নয়); object-position ডান দিকে
      // রাখি যাতে bottom-left nameplate মুখ ঢেকে না দেয়।
      <div className="relative h-full w-full">
        <Image
          src={doctor.avatarUrl}
          alt={doctor.name}
          fill
          priority={priority}
          sizes="(min-width: 1024px) 560px, 100vw"
          className="object-cover object-[78%_top]"
        />
      </div>
    );
  }
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-surface-container text-primary">
      <Stethoscope className="h-12 w-12" aria-hidden="true" />
      <span className="font-display text-title-lg text-on-surface">{doctor.name}</span>
    </div>
  );
}

/**
 * Interactive hero doctor carousel — admin-defined order, max 5 doctors।
 * Autoplay ~7s; hover/focus/manual interaction-এ pause; reduced motion respect করে।
 */
export function HeroDoctorCarousel({ doctors }: { doctors: PublicDoctor[] }) {
  const reduceMotion = useReducedMotion();
  const visibleDoctors = useMemo(() => doctors.slice(0, MAX_HERO_DOCTORS), [doctors]);
  const count = visibleDoctors.length;

  const [index, setIndex] = useState(0);
  const [manualPaused, setManualPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const touchStartX = useRef<number | null>(null);

  // Doctor list কমে গেলে index সীমার মধ্যে রাখি — effect-এ setState না করে derived value ব্যবহার করি।
  const safeIndex = count > 0 ? index % count : 0;

  const paused = manualPaused || hovered || focused;

  useEffect(() => {
    if (count <= 1 || paused || reduceMotion) return;
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % count);
    }, AUTOPLAY_MS);
    return () => window.clearInterval(timer);
  }, [count, paused, reduceMotion]);

  if (count === 0) {
    // Empty state-এও reference carousel frame-এর উচ্চতা ও গঠন বজায় রাখি, যাতে layout shift না হয়।
    return (
      <div className="relative">
        <div className="pointer-events-none absolute -inset-4 rounded-2xl bg-mint-accent/35 blur-2xl" aria-hidden="true" />
        <div className="relative rounded-stitch-xl border border-outline bg-surface p-3 shadow-stitch-xl">
          <div className="relative flex h-64 flex-col items-center justify-center gap-3 overflow-hidden rounded-stitch-lg bg-surface-container px-6 text-center md:h-105">
            <Stethoscope className="h-10 w-10 text-primary" aria-hidden="true" />
            <h2 className="font-display text-title-lg text-on-surface">
              Verified specialists are being added
            </h2>
            <p className="max-w-sm text-body-sm text-on-surface-variant">
              Browse the full directory to find approved, verified specialists and available slots.
            </p>
            <Link
              href="/doctors"
              className="mt-2 inline-flex items-center gap-2 rounded-full bg-deep-teal px-5 py-2.5 font-sans text-label-md text-on-primary transition-colors hover:bg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              Browse all specialists
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const active = visibleDoctors[safeIndex] ?? visibleDoctors[0];
  const hasMultiple = count > 1;

  const goTo = (nextIndex: number) => {
    setManualPaused(true);
    setIndex(((nextIndex % count) + count) % count);
  };

  const handleTouchStart = (event: React.TouchEvent) => {
    touchStartX.current = event.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (event: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const delta = (event.changedTouches[0]?.clientX ?? touchStartX.current) - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) < SWIPE_THRESHOLD) return;
    goTo(delta < 0 ? safeIndex + 1 : safeIndex - 1);
  };

  const specialtyLine =
    typeof active.experienceYears === "number"
      ? `${active.specialty} • ${active.experienceYears} yrs exp`
      : active.specialty;

  const qualificationLine = [active.qualifications, [active.clinic, active.city].filter(Boolean).join(", ")]
    .filter(Boolean)
    .join(" • ");

  return (
    <div
      className="relative"
      role="region"
      aria-roledescription="carousel"
      aria-label="Featured specialists"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false);
      }}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <div className="pointer-events-none absolute -inset-4 rounded-2xl bg-mint-accent/35 blur-2xl" aria-hidden="true" />

      <div className="relative rounded-stitch-xl border border-outline bg-surface p-3 shadow-stitch-xl">
        <div className="relative h-64 overflow-hidden rounded-stitch-lg bg-surface-container md:h-105">
          <AnimatePresence initial={false}>
            <motion.div
              key={active.id}
              className="absolute inset-0"
              initial={reduceMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={reduceMotion ? { duration: 0 } : { duration: 0.3, ease: "easeOut" }}
            >
              <DoctorPortrait doctor={active} priority={safeIndex === 0} />
            </motion.div>
          </AnimatePresence>

          <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-2">
            {active.verifiedBadge ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-outline bg-surface/95 px-3 py-1 font-sans text-label-sm text-deep-teal shadow-soft backdrop-blur">
                <BadgeCheck className="h-4 w-4 text-primary" aria-hidden="true" />
                Verified
              </span>
            ) : (
              <span />
            )}

            {hasMultiple ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-pressed={manualPaused}
                  aria-label={manualPaused ? "Resume doctor carousel autoplay" : "Pause doctor carousel autoplay"}
                  onClick={() => setManualPaused((value) => !value)}
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-outline bg-surface/90 text-on-surface backdrop-blur transition-colors hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {manualPaused ? (
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </button>
                <button
                  type="button"
                  aria-label="Previous doctor"
                  onClick={() => goTo(safeIndex - 1)}
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-outline bg-surface/90 text-on-surface backdrop-blur transition-colors hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Next doctor"
                  onClick={() => goTo(safeIndex + 1)}
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-outline bg-surface/90 text-on-surface backdrop-blur transition-colors hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ) : null}
          </div>

          {typeof active.consultationFee === "number" ? (
            <div className="homepage-float absolute right-3 top-14 flex items-center gap-1.5 rounded-full bg-midnight-navy px-3.5 py-1.5 shadow-card">
              <span className="font-sans text-label-sm text-navy-muted">Fee</span>
              <span className="font-display text-title-md tabular-nums text-mint-accent">
                {formatCurrency(active.consultationFee)}
              </span>
            </div>
          ) : null}

          <div
            className="hero-nameplate p-2.5 text-on-surface md:w-[37%]"
            style={{ background: "rgb(255 255 255 / 0.25)" }}
          >
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
              <span className="font-sans text-label-sm text-deep-teal">{specialtyLine}</span>
              {active.averageRating !== null ? (
                <>
                  <span className="text-on-surface-variant" aria-hidden="true">•</span>
                  <span className="inline-flex items-center gap-0.5 font-sans text-label-sm tabular-nums text-on-surface">
                    <Star className="h-3 w-3 text-warning" aria-hidden="true" />
                    {active.averageRating.toFixed(1)} ({active.reviewCount})
                  </span>
                </>
              ) : null}
              <span className="text-on-surface-variant" aria-hidden="true">•</span>
              <span className="font-sans text-label-sm text-on-surface-variant">Fictional profile</span>
            </div>
            <h2 className="mt-0.5 font-display text-title-md text-on-surface">{active.name}</h2>
            {qualificationLine ? (
              <p className="font-sans text-label-sm leading-snug text-on-surface-variant">
                {qualificationLine}
              </p>
            ) : null}

            <div className="mt-1.5 flex flex-col gap-1.5 border-t border-white/40 pt-1.5">
              <div className="flex items-center gap-1.5 text-deep-teal">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-success" aria-hidden="true" />
                <span className="font-sans text-label-sm">Available for booking</span>
              </div>
              <div className="flex w-full items-center gap-2">
                {isPreviewRecord(active.id) ? (
                  // Preview fixture record — real booking/payment action নিষ্ক্রিয়।
                  <>
                    <span
                      role="img"
                      aria-label={`View ${active.name} profile`}
                      title="View Profile"
                      className="flex h-9 w-9 shrink-0 cursor-not-allowed items-center justify-center rounded-full border border-white/60 bg-white/30 text-deep-teal opacity-60 backdrop-blur"
                    >
                      <UserRound className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="flex h-9 flex-1 cursor-not-allowed items-center justify-center whitespace-nowrap rounded-full bg-deep-teal px-3 font-sans text-label-sm text-on-primary opacity-60">
                      Book Appointment
                    </span>
                  </>
                ) : (
                  <>
                    <Link
                      href={`/doctors/${active.id}`}
                      aria-label={`View ${active.name} profile`}
                      title="View Profile"
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/60 bg-white/30 text-deep-teal backdrop-blur transition-all duration-200 hover:border-mint-accent hover:bg-white/45 hover:shadow-[0_0_14px_rgb(153_246_228_/_0.65)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <UserRound className="h-4 w-4" aria-hidden="true" />
                    </Link>
                    <Link
                      href={`/doctors/${active.id}/book`}
                      className="flex h-9 flex-1 items-center justify-center whitespace-nowrap rounded-full bg-deep-teal px-3 font-sans text-label-sm text-on-primary transition-all duration-200 hover:bg-primary hover:shadow-[0_0_14px_rgb(153_246_228_/_0.65)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                    >
                      Book Appointment
                    </Link>
                  </>
                )}
              </div>
            </div>

            {/* Autoplay progress bar — paused/reduced-motion অবস্থায় থেমে থাকে। */}
            {hasMultiple ? (
              <div className="mt-1.5 h-0.5 w-full overflow-hidden rounded-full bg-white/40">
                <div
                  key={`${active.id}-${safeIndex}`}
                  className="homepage-progress h-full rounded-full bg-primary"
                  style={{ animationPlayState: paused || reduceMotion ? "paused" : "running" }}
                />
              </div>
            ) : null}
          </div>
        </div>

        {/* Mobile: dots + progress (Stitch mobile reference) */}
        {hasMultiple ? (
          <div className="mt-2 flex items-center justify-between gap-3 px-1 md:hidden">
            <div className="flex items-center gap-1.5" role="tablist" aria-label="Doctor slides">
              {visibleDoctors.map((doctor, dotIndex) => {
                const selected = dotIndex === safeIndex;
                return (
                  <button
                    key={doctor.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    aria-label={`Show ${doctor.name}`}
                    onClick={() => goTo(dotIndex)}
                    className={`h-2 rounded-full transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                      selected ? "w-6 bg-primary" : "w-2 bg-outline"
                    }`}
                  />
                );
              })}
            </div>
            <div className="h-1 flex-1 overflow-hidden rounded-full bg-surface-container">
              <div
                key={`m-${active.id}-${safeIndex}`}
                className="homepage-progress h-full rounded-full bg-primary"
                style={{ animationPlayState: paused || reduceMotion ? "paused" : "running" }}
              />
            </div>
          </div>
        ) : null}

        {/* Desktop: thumbnail strip (Stitch desktop reference) */}
        {hasMultiple ? (
          <div
            className="mt-2.5 hidden gap-2 md:grid"
            style={{ gridTemplateColumns: `repeat(${Math.min(count, 5)}, minmax(0, 1fr))` }}
            role="tablist"
            aria-label="Select featured doctor"
          >
            {visibleDoctors.map((doctor, thumbIndex) => {
              const selected = thumbIndex === safeIndex;
              return (
                <button
                  key={doctor.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-label={`Show ${doctor.name}`}
                  onClick={() => goTo(thumbIndex)}
                  className={`flex min-w-0 items-center gap-2 rounded-lg p-1.5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    selected
                      ? "border-2 border-primary bg-soft-mint"
                      : "border border-outline bg-background hover:bg-surface-container"
                  }`}
                >
                  <div className="relative block h-10 w-10 shrink-0 overflow-hidden rounded-md bg-surface-container">
                    {isOptimizableImage(doctor.avatarUrl) ? (
                      <Image
                        src={doctor.avatarUrl}
                        alt=""
                        fill
                        sizes="40px"
                        className="object-cover object-top"
                      />
                    ) : (
                      <span className="flex h-full w-full items-center justify-center text-primary">
                        <Stethoscope className="h-4 w-4" aria-hidden="true" />
                      </span>
                    )}
                  </div>
                  <span className="min-w-0">
                    <span className="block truncate font-sans text-label-sm text-on-surface">
                      {doctor.name}
                    </span>
                    <span
                      className={`block truncate text-[11px] ${
                        selected ? "text-primary" : "text-on-surface-variant"
                      }`}
                    >
                      {doctor.specialty}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        ) : null}
      </div>
    </div>
  );
}
