"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, Search, SlidersHorizontal, X } from "lucide-react";

import { FacilityCard } from "@/components/public/facility-card";
import { DiagnosticDiscovery } from "@/components/clinical/diagnostic-discovery";
import { Pagination } from "@/components/ui/pagination";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { facilitiesApi, type PublicFacilityQuery } from "@/lib/api/facilities";

const ALL = "all";
const CITIES = ["Dhaka", "Chattogram", "Sylhet"] as const;
const DEPARTMENTS = [
  "Cardiology",
  "Dermatology",
  "General Medicine",
  "Neurology",
  "Orthopedics",
  "Pediatrics",
] as const;

type FacilityTypeFilter = "hospital" | "clinic" | "diagnostic_center";

export default function FacilitiesPage() {
  const searchParams = useSearchParams();
  const initialType = searchParams.get("type");
  const [search, setSearch] = useState(searchParams.get("search") ?? "");
  const [type, setType] = useState<string>(
    initialType === "hospital" || initialType === "clinic" || initialType === "diagnostic_center"
      ? initialType
      : ALL,
  );
  const [city, setCity] = useState(searchParams.get("city") ?? "");
  const [department, setDepartment] = useState("");
  const [sort, setSort] = useState<"name_asc" | "newest">("name_asc");
  const [page, setPage] = useState(1);
  const [sheetOpen, setSheetOpen] = useState(false);
  // Tab — existing page-এ diagnostic test discovery যোগ করি (নতুন page নয়)।
  const [tab, setTab] = useState<"facilities" | "diagnostics">("facilities");

  const query: PublicFacilityQuery = {
    page,
    limit: 9,
    search: search.trim() || undefined,
    type: type === ALL ? undefined : (type as FacilityTypeFilter),
    city: city.trim() || undefined,
    department: department.trim() || undefined,
    sort,
  };

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["public-facilities", query],
    queryFn: () => facilitiesApi.list(query),
  });

  const updateFilter = <T,>(setter: (value: T) => void) => (value: T) => {
    setter(value);
    setPage(1);
  };

  const handleSortChange = (value: string) => {
    if (value === "name_asc" || value === "newest") {
      setSort(value);
      setPage(1);
    }
  };

  const resetAll = () => {
    setSearch("");
    setType(ALL);
    setCity("");
    setDepartment("");
    setSort("name_asc");
    setPage(1);
  };

  const activeFilters = [
    type !== ALL
      ? {
          key: "type",
          label:
            type === "hospital" ? "Hospital" : type === "clinic" ? "Clinic" : "Diagnostic Center",
          clear: () => updateFilter(setType)(ALL),
        }
      : null,
    city ? { key: "city", label: city, clear: () => updateFilter(setCity)("") } : null,
    department
      ? { key: "department", label: department, clear: () => updateFilter(setDepartment)("") }
      : null,
  ].filter((item): item is NonNullable<typeof item> => item !== null);

  const filterControls = (
    <>
      <div className="flex flex-col gap-2">
        <span className="font-sans text-label-md text-on-surface">Facility Type</span>
        <div className="flex flex-col gap-1.5">
          {(
            [
              { value: ALL, label: "All Types" },
              { value: "hospital", label: "Hospitals" },
              { value: "clinic", label: "Clinics" },
              { value: "diagnostic_center", label: "Diagnostic Centers" },
            ] as const
          ).map((option) => (
            <label key={option.value} className="flex items-center gap-2 font-sans text-body-sm text-on-surface">
              <input
                type="radio"
                name="facility-type-filter"
                checked={type === option.value}
                onChange={() => updateFilter(setType)(option.value)}
                className="accent-primary"
              />
              {option.label}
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
                name="facility-city-filter"
                checked={city === item}
                onChange={() => updateFilter(setCity)(item)}
                className="accent-primary"
              />
              {item}
            </label>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-2 border-t border-outline pt-3">
        <span className="font-sans text-label-md text-on-surface">Key Departments</span>
        <div className="flex flex-col gap-1.5">
          {DEPARTMENTS.map((item) => (
            <label key={item} className="flex items-center gap-2 font-sans text-body-sm text-on-surface">
              <input
                type="radio"
                name="facility-department-filter"
                checked={department === item}
                onChange={() => updateFilter(setDepartment)(item)}
                className="accent-primary"
              />
              {item}
            </label>
          ))}
        </div>
      </div>
    </>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 md:px-6 md:py-10">
      <div className="mb-6 flex flex-col gap-1">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 font-sans text-label-md text-on-surface-variant">
          <Link href="/" className="hover:text-deep-teal">Home</Link>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="text-deep-teal">Facility Directory</span>
        </nav>
        <h1 className="font-display text-headline-lg-mobile text-on-surface md:text-headline-lg">
          Verified hospitals, clinics &amp; diagnostic centers.
        </h1>
        <p className="font-sans text-body-md text-on-surface-variant">
          Explore healthcare facilities across Bangladesh with department directories and affiliated
          specialists.
        </p>
      </div>

      {/* Tab switch — facilities vs diagnostic tests */}
      <div
        role="tablist"
        aria-label="Facility directory sections"
        className="mb-6 flex w-fit items-center gap-1 rounded-full border border-outline bg-surface p-1"
      >
        {(
          [
            { key: "facilities", label: "Facilities" },
            { key: "diagnostics", label: "Diagnostic Tests" },
          ] as const
        ).map((item) => {
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.key)}
              className={`rounded-full px-4 py-2 font-sans text-label-md transition-colors ${
                active
                  ? "bg-deep-teal text-on-primary"
                  : "text-on-surface-variant hover:text-on-surface"
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {tab === "diagnostics" ? (
        <DiagnosticDiscovery />
      ) : (
        <>

      {/* Search bar */}
      <div className="mb-6 rounded-xl border border-outline bg-surface p-3 shadow-soft">
        <div className="grid grid-cols-1 gap-2 md:grid-cols-12 md:items-center">
          <div className="px-3 py-2 md:col-span-6 md:border-r md:border-outline">
            <label className="flex flex-col gap-1">
              <span className="font-sans text-label-sm text-on-surface-variant">
                Search facility name or department
              </span>
              <div className="flex items-center gap-2">
                <Search className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <input
                  type="search"
                  value={search}
                  onChange={(event) => updateFilter(setSearch)(event.target.value)}
                  placeholder="Hospital, clinic, diagnostic..."
                  className="w-full border-0 bg-transparent p-0 font-sans text-body-md text-on-surface placeholder:text-secondary-text focus:outline-none focus:ring-0"
                />
              </div>
            </label>
          </div>
          <div className="px-3 py-2 md:col-span-3 md:border-r md:border-outline">
            <label className="flex flex-col gap-1">
              <span className="font-sans text-label-sm text-on-surface-variant">City / District</span>
              <select
                value={city}
                onChange={(event) => updateFilter(setCity)(event.target.value)}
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
                onChange={(event) => handleSortChange(event.target.value)}
                className="w-full border-0 bg-transparent p-0 font-sans text-body-md text-on-surface focus:outline-none focus:ring-0"
              >
                <option value="name_asc">Name (A–Z)</option>
                <option value="newest">Newest</option>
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

        <div className="flex min-w-0 flex-col gap-4 lg:col-span-9">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-outline bg-surface px-4 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-sans text-label-md tabular-nums text-on-surface">
                {data ? `${data.total} ${data.total === 1 ? "facility" : "facilities"}` : "Loading…"}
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
                <Skeleton key={index} className="h-80 w-full rounded-xl" />
              ))}
            </div>
          ) : isError ? (
            <ErrorState message={getApiErrorMessage(error)} onRetry={() => void refetch()} />
          ) : !data || data.data.length === 0 ? (
            <EmptyState
              title="No facilities found"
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
                {data.data.map((facility) => (
                  <FacilityCard key={facility.id} facility={facility} />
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
          aria-label="Filter facilities"
          className="fixed inset-0 z-50 flex items-end bg-midnight-navy/60 backdrop-blur-sm lg:hidden"
        >
          <div className="flex max-h-[85vh] w-full flex-col gap-4 overflow-y-auto rounded-t-2xl border-t border-outline bg-surface p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-title-md text-on-surface">Filter Facilities</h2>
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
        </>
      )}
    </div>
  );
}
