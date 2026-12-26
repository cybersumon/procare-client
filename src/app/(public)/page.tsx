"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarCheck,
  ChevronDown,
  ClipboardCheck,
  Microscope,
  Search,
  ShieldCheck,
  Stethoscope,
  UserRoundSearch,
  Video,
} from "lucide-react";

import { FeaturedFacilities } from "@/components/homepage/featured-facilities";
import { FeaturedSpecialists } from "@/components/homepage/featured-specialists";
import { HeroDoctorCarousel } from "@/components/homepage/hero-doctor-carousel";
import { HomepageSearch } from "@/components/homepage/homepage-search";
import { HomepageStatistics } from "@/components/homepage/homepage-statistics";
import { HomepageTestimonials } from "@/components/homepage/homepage-testimonials";
import { SpecialtyGrid } from "@/components/homepage/specialty-grid";
import { loadHomepagePreview } from "@/components/homepage/homepage-preview";
import { ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { homepageApi, type HomepageData } from "@/lib/api/homepage";

const JOURNEY_STEPS = [
  {
    icon: Search,
    title: "Find a Doctor",
    description: "Search verified specialists by department, city, or name.",
  },
  {
    icon: CalendarCheck,
    title: "Choose Facility & Time",
    description: "Select a convenient chamber location and an open appointment slot.",
  },
  {
    icon: ShieldCheck,
    title: "Book & Pay",
    description: "Confirm your visit and pay BDT fees securely via SSLCommerz.",
  },
  {
    icon: ClipboardCheck,
    title: "Attend Appointment",
    description: "Join online or visit in person with your booking reference.",
  },
];

const TRUST_POINTS = [
  {
    icon: ShieldCheck,
    title: "Verified Doctors",
    description: "Administrative verification and facility affiliation checks before listing.",
  },
  {
    icon: CalendarCheck,
    title: "SSLCommerz Payments",
    description: "Local cards and mobile banking in BDT with server-validated payment status.",
  },
  {
    icon: Stethoscope,
    title: "Transparent BDT Fees",
    description: "Consultation fees are shown before you confirm any booking.",
  },
  {
    icon: UserRoundSearch,
    title: "Role-Based Dashboards",
    description: "Separate workspaces for patients, doctors, operators, and admins.",
  },
];

const FAQS = [
  {
    question: "How do I book an appointment on ProCare?",
    answer:
      "Search by doctor, specialty, or facility, open a profile, pick an available slot, and complete payment via SSLCommerz.",
  },
  {
    question: "What payment methods are supported?",
    answer:
      "Payments are processed through SSLCommerz Sandbox in BDT. Only a validated payment confirms a pending booking.",
  },
  {
    question: "Can I cancel or reschedule an appointment?",
    answer:
      "Pending appointments can be cancelled by the patient who owns the booking. Rescheduling depends on available slots.",
  },
  {
    question: "How do doctors and facility operators join?",
    answer:
      "Doctors submit an application for admin verification. Facility operators are assigned by an administrator.",
  },
];

export default function HomePage() {
  const searchParams = useSearchParams();
  const previewParam = searchParams.get("preview");
  const [previewData, setPreviewData] = useState<HomepageData | null>(null);

  // Development-only populated preview — production-এ loader সবসময় null দেয়।
  useEffect(() => {
    let cancelled = false;
    void loadHomepagePreview(previewParam).then((fixture) => {
      if (!cancelled) setPreviewData(fixture);
    });
    return () => {
      cancelled = true;
    };
  }, [previewParam]);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["public-homepage"],
    queryFn: () => homepageApi.get(),
    enabled: previewData === null,
  });

  // API ব্যর্থ হলেও static section গুলো দৃশ্যমান থাকে; শুধু dynamic section-এ localized state দেখাই।
  const homepage = previewData ?? data?.data;
  const errorMessage = isError ? getApiErrorMessage(error) : null;
  const retry = () => void refetch();

  return (
    <div>
      {/* Hero — editorial left column + interactive doctor carousel */}
      <section className="relative overflow-hidden bg-linear-to-b from-soft-mint/60 via-background to-background pb-14 pt-8 md:pb-section-lg">
        <div className="mx-auto max-w-7xl px-4 md:px-6">
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
            <div className="flex flex-col items-start gap-5 lg:col-span-6">
              <span className="inline-flex items-center gap-2 rounded-full border border-outline bg-surface px-4 py-1.5 shadow-soft">
                <span className="h-2 w-2 rounded-full bg-primary" aria-hidden="true" />
                <span className="font-sans text-label-md text-deep-teal">
                  ProCare Bangladesh • HealthTech Platform
                </span>
              </span>

              <h1 className="font-display text-stitch-display-xl-mobile text-balance text-on-surface md:text-stitch-display-xl">
                Exceptional care. Designed around you.
              </h1>

              <p className="max-w-xl text-pretty text-body-lg text-on-surface-variant">
                Connect with verified doctors, explore accredited hospitals and diagnostic centers
                across Dhaka, Chattogram, and Sylhet, and book with transparent BDT consultation
                fees.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  href="#smart-search"
                  className="inline-flex items-center gap-2 rounded-full bg-deep-teal px-8 py-4 font-sans text-label-lg text-on-primary shadow-stitch-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 motion-reduce:transform-none"
                >
                  <span>Book Appointment</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href="#featured-doctors"
                  className="inline-flex items-center gap-2 rounded-full border border-outline bg-surface px-8 py-4 font-sans text-label-lg text-on-surface transition-colors hover:bg-surface-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span>Explore Doctors</span>
                </Link>
              </div>

              {homepage ? (
                <HomepageStatistics statistics={homepage.statistics} />
              ) : isLoading ? (
                <div className="grid w-full max-w-xl grid-cols-2 gap-4 border-t border-outline pt-4 sm:grid-cols-4" aria-hidden="true">
                  {Array.from({ length: 4 }).map((_, index) => (
                    <div key={index} className="flex flex-col gap-2">
                      <Skeleton className="h-7 w-14" />
                      <Skeleton className="h-4 w-24" />
                    </div>
                  ))}
                </div>
              ) : null}
            </div>

            <div className="lg:col-span-6">
              {homepage ? (
                <HeroDoctorCarousel doctors={homepage.heroDoctors} />
              ) : isLoading ? (
                <Skeleton className="h-120 w-full rounded-xl" />
              ) : (
                <div className="rounded-xl border border-outline bg-surface p-3 shadow-elevated">
                  <div className="flex h-80 flex-col items-center justify-center gap-3 rounded-lg bg-surface-container px-6 text-center sm:h-105">
                    <Stethoscope className="h-10 w-10 text-primary" aria-hidden="true" />
                    <p className="max-w-sm text-body-sm text-on-surface-variant">
                      Featured specialists could not be loaded right now.
                    </p>
                    <button
                      type="button"
                      onClick={retry}
                      className="rounded-full bg-deep-teal px-5 py-2.5 font-sans text-label-md text-on-primary transition-colors hover:bg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                    >
                      Retry
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          <HomepageSearch />
        </div>
      </section>

      {homepage ? (
        <SpecialtyGrid specialties={homepage.specialties} />
      ) : isLoading ? (
        <section className="border-y border-outline bg-surface py-14 md:py-section-lg">
          <div className="mx-auto max-w-7xl px-4 md:px-6">
            <Skeleton className="mb-6 h-10 w-64" />
            <div className="flex flex-wrap gap-2">
              {Array.from({ length: 6 }).map((_, index) => (
                <Skeleton key={index} className="h-14 w-40 rounded-full" />
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* Services bento — only supported functionality */}
      <section className="bg-background py-14 md:py-section-lg">
        <div className="mx-auto max-w-7xl px-4 md:px-6">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <h2 className="max-w-lg text-balance font-display text-headline-lg-mobile text-on-surface md:text-headline-lg">
              One connected platform for every stage of care.
            </h2>
            <p className="max-w-sm text-body-md text-on-surface-variant">
              Built on verified provider profiles, facility directories, and secure SSLCommerz checkout.
            </p>
          </div>

          <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
            <div className="flex flex-col justify-between gap-8 rounded-xl bg-midnight-navy p-8 text-on-navy lg:col-span-5">
              <div className="flex items-center justify-between">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-navy-elevated text-mint-accent">
                  <UserRoundSearch className="h-6 w-6" aria-hidden="true" />
                </span>
                <Link
                  href="/doctors"
                  aria-label="Find a Doctor"
                  className="flex h-11 w-11 items-center justify-center rounded-full bg-navy-elevated text-on-navy transition-colors hover:bg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <ArrowUpRight className="h-5 w-5" aria-hidden="true" />
                </Link>
              </div>
              <div className="flex flex-col gap-2">
                <span className="font-sans text-label-md text-mint-accent">Doctor Discovery</span>
                <h3 className="font-display text-headline-md text-on-navy">Find a Doctor</h3>
                <p className="text-body-md text-navy-muted">
                  Filter specialists by clinical department, city, and transparent BDT fee.
                </p>
              </div>
            </div>

            <div className="relative flex min-h-72 flex-col justify-end overflow-hidden rounded-xl bg-midnight-navy lg:col-span-7">
              <div className="absolute inset-0 bg-linear-to-t from-midnight-navy via-midnight-navy/70 to-navy-elevated" aria-hidden="true" />
              <div className="relative z-10 flex items-end justify-between gap-6 p-8">
                <div className="flex max-w-md flex-col gap-1">
                  <span className="font-sans text-label-md text-mint-accent">Facility Directory</span>
                  <h3 className="font-display text-headline-md text-on-navy">Hospitals &amp; Clinics</h3>
                  <p className="text-body-md text-navy-muted">
                    Explore verified clinics and diagnostic centers across Bangladesh.
                  </p>
                </div>
                <Link
                  href="/facilities"
                  aria-label="Browse Hospitals and Clinics"
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-mint-accent text-midnight-navy transition-colors hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <ArrowUpRight className="h-5 w-5" aria-hidden="true" />
                </Link>
              </div>
            </div>

            <div className="flex flex-col justify-between gap-6 rounded-xl bg-mint-accent p-8 text-midnight-navy lg:col-span-4">
              <div className="flex items-center justify-between">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-surface text-deep-teal">
                  <CalendarCheck className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="rounded-full bg-midnight-navy px-3 py-1 font-sans text-label-sm text-on-navy">
                  SSLCommerz
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <h3 className="font-display text-title-lg text-midnight-navy">Appointment Booking</h3>
                <p className="text-body-md text-deep-teal">
                  Reserve open chamber slots and receive digital receipts.
                </p>
              </div>
            </div>

            <div className="flex flex-col justify-between gap-6 rounded-xl border border-outline bg-surface p-8 lg:col-span-4">
              <div className="flex items-center justify-between">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-soft-mint text-deep-teal">
                  <Microscope className="h-5 w-5" aria-hidden="true" />
                </span>
                <Link
                  href="/facilities"
                  aria-label="Diagnostic Centers"
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-outline text-on-surface transition-colors hover:bg-surface-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
              <div className="flex flex-col gap-1">
                <h3 className="font-display text-title-lg text-on-surface">Diagnostic Centers</h3>
                <p className="text-body-md text-on-surface-variant">
                  Locate pathology, radiology, and imaging facilities near you.
                </p>
              </div>
            </div>

            <div className="flex flex-col justify-between gap-6 rounded-xl border border-outline bg-surface-container p-8 lg:col-span-4">
              <div className="flex items-center justify-between">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-surface text-deep-teal">
                  <Video className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="rounded-full border border-outline bg-surface px-3 py-1 font-sans text-label-sm text-warning">
                  Online Care
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <h3 className="font-display text-title-lg text-on-surface">Telemedicine</h3>
                <p className="text-body-md text-on-surface-variant">
                  Book online consultations with verified specialists.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {homepage ? (
        <>
          <FeaturedSpecialists doctors={homepage.featuredSpecialists} />
          <FeaturedFacilities facilities={homepage.featuredFacilities} />
        </>
      ) : isLoading ? (
        <>
          <section className="border-t border-outline bg-surface py-14 md:py-section-lg">
            <div className="mx-auto max-w-7xl px-4 md:px-6">
              <Skeleton className="mb-6 h-10 w-64" />
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                {Array.from({ length: 6 }).map((_, index) => (
                  <Skeleton key={index} className="h-96 w-full rounded-xl" />
                ))}
              </div>
            </div>
          </section>
          <section className="bg-background py-14 md:py-section-lg">
            <div className="mx-auto max-w-7xl px-4 md:px-6">
              <Skeleton className="mb-6 h-10 w-64" />
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                {Array.from({ length: 3 }).map((_, index) => (
                  <Skeleton key={index} className="h-72 w-full rounded-xl" />
                ))}
              </div>
            </div>
          </section>
        </>
      ) : errorMessage ? (
        <section className="border-t border-outline bg-surface py-14 md:py-section-lg">
          <div className="mx-auto max-w-3xl px-4 md:px-6">
            <ErrorState message={errorMessage} onRetry={retry} />
          </div>
        </section>
      ) : null}

      {/* How it works */}
      <section id="how-it-works" className="border-t border-outline bg-surface py-14 md:py-section-lg">
        <div className="mx-auto max-w-7xl px-4 md:px-6">
          <div className="mb-8 max-w-2xl">
            <h2 className="mb-1 text-balance font-display text-headline-lg-mobile text-on-surface md:text-headline-lg">
              From search to consultation in four steps.
            </h2>
            <p className="text-body-md text-on-surface-variant">
              A connected booking journey built around clarity and zero waiting-room guesswork.
            </p>
          </div>
          <ol className="grid grid-cols-1 gap-6 border-t border-outline pt-8 sm:grid-cols-2 lg:grid-cols-4">
            {JOURNEY_STEPS.map((step, index) => (
              <li
                key={step.title}
                className="flex flex-col gap-4 border-outline pr-4 lg:border-r lg:last:border-r-0"
              >
                <div className="flex items-center justify-between">
                  <span className="font-display text-headline-lg tabular-nums text-primary">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <step.icon className="h-5 w-5 text-deep-teal" aria-hidden="true" />
                </div>
                <h3 className="font-display text-title-lg text-on-surface">{step.title}</h3>
                <p className="text-body-md text-on-surface-variant">{step.description}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Why ProCare */}
      <section id="why-procare" className="bg-midnight-navy py-14 text-on-navy md:py-section-lg">
        <div className="mx-auto max-w-7xl px-4 md:px-6">
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
            <div className="flex flex-col gap-6 lg:col-span-5">
              <span className="font-sans text-label-md text-mint-accent">Why ProCare</span>
              <h2 className="text-balance font-display text-headline-lg-mobile text-on-navy md:text-headline-lg">
                Built for clinical trust, transparent fees, and calm coordination.
              </h2>
              <p className="text-body-md text-navy-muted">
                Every profile, facility affiliation, and payment flow is structured for clarity
                across patients, doctors, and facility operators.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7">
              {TRUST_POINTS.map((point) => (
                <div key={point.title} className="flex flex-col gap-2 rounded-lg bg-navy-elevated p-6">
                  <point.icon className="h-6 w-6 text-mint-accent" aria-hidden="true" />
                  <h3 className="font-display text-title-lg text-on-navy">{point.title}</h3>
                  <p className="text-body-sm text-navy-muted">{point.description}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {homepage ? <HomepageTestimonials testimonials={homepage.testimonials} /> : null}

      {/* FAQ */}
      <section className="border-t border-outline bg-surface py-14 md:py-section-lg">
        <div className="mx-auto max-w-7xl px-4 md:px-6">
          <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
            <div className="flex flex-col gap-4 lg:col-span-5">
              <h2 className="text-balance font-display text-headline-lg-mobile text-on-surface md:text-headline-lg">
                Frequently asked questions.
              </h2>
              <p className="text-body-md text-on-surface-variant">
                Everything you need to know about booking appointments, SSLCommerz payments, and
                facility discovery.
              </p>
            </div>
            <div className="flex flex-col divide-y divide-outline border-y border-outline lg:col-span-7">
              {FAQS.map((faq) => (
                <details key={faq.question} className="group">
                  <summary className="flex w-full cursor-pointer list-none items-center justify-between gap-4 py-6 text-left font-display text-title-md text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    <span>{faq.question}</span>
                    <ChevronDown
                      className="h-5 w-5 shrink-0 text-primary transition-transform group-open:rotate-180"
                      aria-hidden="true"
                    />
                  </summary>
                  <p className="pb-6 text-body-md text-on-surface-variant">{faq.answer}</p>
                </details>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="bg-midnight-navy py-14 text-center text-on-navy md:py-section-lg">
        <div className="mx-auto flex max-w-5xl flex-col items-center gap-6 px-4 md:px-6">
          <span className="font-sans text-label-md text-mint-accent">ProCare Bangladesh</span>
          <h2 className="text-balance font-display text-display-responsive text-on-navy">
            Your health deserves the right care.
          </h2>
          <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
            <Link
              href="#smart-search"
              className="inline-flex items-center gap-2 rounded-full bg-mint-accent px-8 py-4 font-sans text-label-lg text-midnight-navy transition-colors hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              <span>Book Appointment</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              href="/doctors"
              className="inline-flex items-center gap-2 rounded-full border border-navy-elevated bg-navy-elevated px-8 py-4 font-sans text-label-lg text-on-navy transition-colors hover:bg-deep-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span>Explore Doctors</span>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
