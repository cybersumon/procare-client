"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, Search, SlidersHorizontal, X } from "lucide-react";

import { DoctorCard } from "@/components/public/doctor-card";
import { Pagination } from "@/components/ui/pagination";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { doctorsApi, type PublicDoctorQuery } from "@/lib/api/doctors";

const SPECIALTIES = [
  "Cardiology",
  "Dermatology",
  "General Medicine",
  "Neurology",
  "Orthopedics",
  "Pediatrics",
] as const;

const CITIES = ["Dhaka", "Chattogram", "Sylhet"] as const;

const FEE_RANGES = [
  { key: "under800", label: "Under ৳800", minFee: undefined, maxFee: 800 },
  { key: "800to1500", label: "৳800 – ৳1,500", minFee: 800, maxFee: 1500 },
  { key: "above1500", label: "Above ৳1,500", minFee: 1500, maxFee: undefined },
] as const;

/** অভিজ্ঞতা ফিল্টার — backend `minExperience` (experienceYears >= মান)। */
const EXPERIENCE_RANGES = [
  { key: "5", label: "5+ years", minExperience: 5 },
  { key: "10", label: "10+ years", minExperience: 10 },
  { key: "15", label: "15+ years", minExperience: 15 },
] as const;

/** আসন্ন available slot আছে কিনা — প্রকৃত schedule ডেটা থেকে। */
const AVAILABILITY_OPTIONS = [
  { key: "any", label: "Any availability" },
  { key: "online", label: "Online consultation" },
  { key: "in_person", label: "In-person visit" },
] as const;

const SORT_OPTIONS: Array<{ value: NonNullable<PublicDoctorQuery["sort"]>; label: string }> = [
  { value: "newest", label: "Recommended" },
  { value: "fee_asc", label: "Fee: Low to High" },
  { value: "fee_desc", label: "Fee: High to Low" },
  { value: "rating_desc", label: "Top Rated" },
];

export default function DoctorsPage() {
  const searchParams = useSearchParams();
  const [name, setName] = useState(searchParams.get("search") ?? "");
  const [specialty, setSpecialty] = useState(searchParams.get("specialty") ?? "");
  const [city, setCity] = useState(searchParams.get("city") ?? "");
  const [feeKey, setFeeKey] = useState<string>("");
  const [experienceKey, setExperienceKey] = useState<string>("");
  const [availability, setAvailability] = useState<string>("");
  const [sort, setSort] = useState<NonNullable<PublicDoctorQuery["sort"]>>("newest");
  const [page, setPage] = useState(1);
  const [sheetOpen, setSheetOpen] = useState(false);

  const feeRange = FEE_RANGES.find((range) => range.key === feeKey);
  const experienceRange = EXPERIENCE_RANGES.find((range) => range.key === experienceKey);
  const availabilityOption = AVAILABILITY_OPTIONS.find((option) => option.key === availability);

  const query: PublicDoctorQuery = {
    page,
    limit: 9,
    name: name.trim() || undefined,
    specialty: specialty.trim() || undefined,
    city: city.trim() || undefined,
    minFee: feeRange?.minFee,
    maxFee: feeRange?.maxFee,
    minExperience: experienceRange?.minExperience,
    availability: availabilityOption?.key,
    sort,
  };

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["public-doctors", query],
    queryFn: () => doctorsApi.list(query),
  });

  const update = <T,>(setter: (value: T) => void) => (value: T) => {
    setter(value);
    setPage(1);
  };

  const activeFilters = [
    city ? { key: "city", label: city, clear: () => update(setCity)("") } : null,
    specialty ? { key: "specialty", label: specialty, clear: () => update(setSpecialty)("") } : null,
    feeRange ? { key: "fee", label: feeRange.label, clear: () => update(setFeeKey)("") } : null,
    experienceRange
      ? { key: "experience", label: experienceRange.label, clear: () => update(setExperienceKey)("") }
      : null,
    availabilityOption
      ? {
          key: "availability",
          label: availabilityOption.label,
          clear: () => update(setAvailability)(""),
        }
      : null,
  ].filter((item): item is NonNullable<typeof item> => item !== null);

  const resetAll = () => {
    setName("");
    setSpecialty("");
    setCity("");
    setFeeKey("");
    setExperienceKey("");
    setAvailability("");
    setSort("newest");
    setPage(1);
  };

  const filterControls = (
    <>
      <div className="flex flex-col gap-2">
        <span className="font-sans text-label-md text-on-surface">Medical Specialty</span>
        <div className="flex flex-col gap-1.5">
          {SPECIALTIES.map((item) => (
            <label key={item} className="flex items-center gap-2 font-sans text-body-sm text-on-surface">
              <input
                type="radio"
                name="doctor-specialty-filter"
                checked={specialty === item}
                onChange={() => update(setSpecialty)(item)}
                className="accent-primary"
              />
              {item}
            </label>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-2 border-t border-outline pt-3">
        <span className="font-sans text-label-md text-on-surface">Consultation Fee (BDT)</span>
        <div className="flex flex-col gap-1.5">
          {FEE_RANGES.map((range) => (
            <label key={range.key} className="flex items-center gap-2 font-sans text-body-sm text-on-surface">
              <input
                type="radio"
                name="doctor-fee-filter"
                checked={feeKey === range.key}
                onChange={() => update(setFeeKey)(range.key)}
                className="accent-primary"
              />
              {range.label}
            </label>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-2 border-t border-outline pt-3">
        <span className="font-sans text-label-md text-on-surface">City</span>
        <div className="flex flex-col gap-1.5">
          {CITIES.map((item) => (
            <label key={item} className="flex items-center gap-2 font-sans text-body-sm text-on-surface">
              <input
                type="radio"
                name="doctor-city-filter"
                checked={city === item}
                onChange={() => update(setCity)(item)}
                className="accent-primary"
              />
              {item}
            </label>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-2 border-t border-outline pt-3">
        <span className="font-sans text-label-md text-on-surface">Experience</span>
        <div className="flex flex-col gap-1.5">
          {EXPERIENCE_RANGES.map((range) => (
            <label key={range.key} className="flex items-center gap-2 font-sans text-body-sm text-on-surface">
              <input
                type="radio"
                name="doctor-experience-filter"
                checked={experienceKey === range.key}
                onChange={() => update(setExperienceKey)(range.key)}
                className="accent-primary"
              />
              {range.label}
            </label>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-2 border-t border-outline pt-3">
        <span className="font-sans text-label-md text-on-surface">Availability</span>
        <div className="flex flex-col gap-1.5">
          {AVAILABILITY_OPTIONS.map((option) => (
            <label key={option.key} className="flex items-center gap-2 font-sans text-body-sm text-on-surface">
              <input
                type="radio"
                name="doctor-availability-filter"
                checked={availability === option.key}
                onChange={() => update(setAvailability)(option.key)}
                className="accent-primary"
              />
              {option.label}
            </label>
          ))}
        </div>
      </div>
    </>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 md:px-6 md:py-10">
      {/* Breadcrumb + heading */}
      <div className="mb-6 flex flex-col gap-1">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 font-sans text-label-md text-on-surface-variant">
          <Link href="/" className="hover:text-deep-teal">Home</Link>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="text-deep-teal">Doctor Directory</span>
        </nav>
        <h1 className="font-display text-headline-lg-mobile text-on-surface md:text-headline-lg">
          Find verified specialists
        </h1>
        <p className="font-sans text-body-md text-on-surface-variant">
          Browse approved, verified and active specialists across Bangladesh.
        </p>
      </div>

      {/* Search bar */}
      <div className="mb-6 rounded-xl border border-outline bg-surface p-3 shadow-soft">
        <div className="grid grid-cols-1 gap-2 md:grid-cols-12 md:items-center">
          <div className="px-3 py-2 md:col-span-6 md:border-r md:border-outline">
            <label className="flex flex-col gap-1">
              <span className="font-sans text-label-sm text-on-surface-variant">
                Search doctor name or specialty
              </span>
              <div className="flex items-center gap-2">
                <Search className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <input
                  type="search"
                  value={name}
                  onChange={(event) => update(setName)(event.target.value)}
                  placeholder="Dr. Farhana, Cardiology, Pediatrics..."
                  className="w-full border-0 bg-transparent p-0 font-sans text-body-md text-on-surface placeholder:text-secondary-text focus:outline-none focus:ring-0"
                />
              </div>
            </label>
          </div>
          <div className="px-3 py-2 md:col-span-3 md:border-r md:border-outline">
            <label className="flex flex-col gap-1">
              <span className="font-sans text-label-sm text-on-surface-variant">City / Location</span>
              <select
                value={city}
                onChange={(event) => update(setCity)(event.target.value)}
                className="w-full border-0 bg-transparent p-0 font-sans text-body-md text-on-surface focus:outline-none focus:ring-0"
              >
                <option value="">All Bangladesh</option>
                {CITIES.map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="px-3 py-2 md:col-span-3">
            <label className="flex flex-col gap-1">
              <span className="font-sans text-label-sm text-on-surface-variant">Sort by</span>
              <select
                value={sort}
                onChange={(event) => update(setSort)(event.target.value as NonNullable<PublicDoctorQuery["sort"]>)}
                className="w-full border-0 bg-transparent p-0 font-sans text-body-md text-on-surface focus:outline-none focus:ring-0"
              >
                {SORT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </label>
          </div>
        </div>
      </div>

      {/* Mobile filter trigger */}
      <div className="mb-4 flex items-center gap-2 md:hidden">
        <button
          type="button"
          onClick={() => setSheetOpen(true)}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-outline bg-background py-2.5 font-sans text-label-md text-on-surface"
        >
          <SlidersHorizontal className="h-4 w-4 text-primary" aria-hidden="true" />
          Filters{activeFilters.length > 0 ? ` (${activeFilters.length})` : ""}
        </button>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Desktop sidebar filters */}
        <aside className="hidden flex-col gap-5 rounded-xl border border-outline bg-surface p-5 lg:col-span-3 lg:flex">
          <div className="flex items-center justify-between border-b border-outline pb-3">
            <h2 className="font-display text-title-md text-on-surface">Filters</h2>
            <button
              type="button"
              onClick={resetAll}
              className="font-sans text-label-sm text-primary hover:underline"
            >
              Reset all
            </button>
          </div>
          {filterControls}
        </aside>

        {/* Results */}
        <div className="flex min-w-0 flex-col gap-4 lg:col-span-9">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-outline bg-surface px-4 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-sans text-label-md tabular-nums text-on-surface">
                {data ? `${data.total} ${data.total === 1 ? "doctor" : "doctors"}` : "Loading…"}
              </span>
              {activeFilters.map((filter) => (
                <span
                  key={filter.key}
                  className="inline-flex items-center gap-1.5 rounded-full border border-outline bg-soft-mint px-3 py-1 font-sans text-label-sm text-deep-teal"
                >
                  {filter.label}
                  <button type="button" aria-label={`Remove ${filter.label} filter`} onClick={filter.clear}>
                    <X className="h-3 w-3" aria-hidden="true" />
                  </button>
                </span>
              ))}
            </div>
            {activeFilters.length > 0 ? (
              <button
                type="button"
                onClick={resetAll}
                className="font-sans text-label-sm text-primary hover:underline"
              >
                Clear filters
              </button>
            ) : null}
          </div>

          {isLoading ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              {Array.from({ length: 6 }).map((_, index) => (
                <Skeleton key={index} className="h-96 w-full rounded-xl" />
              ))}
            </div>
          ) : isError ? (
            <ErrorState message={getApiErrorMessage(error)} onRetry={() => void refetch()} />
          ) : !data || data.data.length === 0 ? (
            <EmptyState
              title="No specialists found"
              description="Try adjusting your search or filters."
              action={
                <button
                  type="button"
                  onClick={resetAll}
                  className="rounded-full border border-outline bg-surface px-4 py-2 font-sans text-label-md text-on-surface hover:bg-surface-container"
                >
                  Clear filters
                </button>
              }
            />
          ) : (
            <>
              <div className="grid grid-cols-1 items-stretch gap-5 sm:grid-cols-2">
                {data.data.map((doctor) => (
                  <DoctorCard key={doctor.id} doctor={doctor} />
                ))}
              </div>
              <Pagination page={data.page} limit={data.limit} total={data.total} onPageChange={setPage} />
            </>
          )}
        </div>
      </div>

      {/* Mobile filter bottom sheet */}
      {sheetOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Filter doctors"
          className="fixed inset-0 z-50 flex items-end bg-midnight-navy/60 backdrop-blur-sm lg:hidden"
        >
          <div className="flex max-h-[85vh] w-full flex-col gap-4 overflow-y-auto rounded-t-2xl border-t border-outline bg-surface p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-title-md text-on-surface">Filter Doctors</h2>
              <button
                type="button"
                aria-label="Close filters"
                onClick={() => setSheetOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-outline"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            {filterControls}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={resetAll}
                className="flex-1 rounded-full border border-outline py-3 font-sans text-label-lg text-on-surface"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => setSheetOpen(false)}
                className="flex-1 rounded-full bg-deep-teal py-3 font-sans text-label-lg text-on-primary"
              >
                Apply Filters
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
