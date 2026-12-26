"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { FlaskConical, Home, MapPin, Search, SlidersHorizontal } from "lucide-react";

import { DiagnosticBookingDialog } from "@/components/clinical/diagnostic-booking-dialog";
import { Pagination } from "@/components/ui/pagination";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import {
  diagnosticsApi,
  type DiagnosticCategory,
  type DiagnosticService,
} from "@/lib/api/diagnostics";
import { formatCurrency } from "@/lib/utils";

const SORTS = [
  { value: "newest", label: "Newest" },
  { value: "price_asc", label: "Price: low to high" },
  { value: "price_desc", label: "Price: high to low" },
  { value: "name_asc", label: "Name (A–Z)" },
] as const;

/**
 * Diagnostic test discovery — existing facilities page-এর tab হিসেবে render হয়।
 * সব দাম, preparation ও availability facility-provided; কোনো অনুমান নয়।
 */
export function DiagnosticDiscovery() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<DiagnosticCategory | "all">("all");
  const [homeCollection, setHomeCollection] = useState<"all" | "true">("all");
  const [sort, setSort] = useState<(typeof SORTS)[number]["value"]>("newest");
  const [page, setPage] = useState(1);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [bookingService, setBookingService] = useState<DiagnosticService | null>(null);

  const categoriesQuery = useQuery({
    queryKey: ["diagnostic-categories"],
    queryFn: () => diagnosticsApi.categories(),
  });

  const query = useMemo(
    () => ({
      page,
      limit: 9,
      search: search.trim() || undefined,
      category: category === "all" ? undefined : category,
      homeCollection: homeCollection === "all" ? undefined : ("true" as const),
      sort,
    }),
    [page, search, category, homeCollection, sort],
  );

  const servicesQuery = useQuery({
    queryKey: ["diagnostic-services", query],
    queryFn: () => diagnosticsApi.services(query),
  });

  const categories = categoriesQuery.data?.data ?? [];
  const services = servicesQuery.data?.data ?? [];
  const total = servicesQuery.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / 9));

  const activeFilters: string[] = [];
  if (category !== "all") {
    activeFilters.push(categories.find((c) => c.key === category)?.label ?? category);
  }
  if (homeCollection === "true") activeFilters.push("Home collection");
  if (search.trim()) activeFilters.push(`"${search.trim()}"`);

  const resetAll = () => {
    setSearch("");
    setCategory("all");
    setHomeCollection("all");
    setSort("newest");
    setPage(1);
  };

  const filterControls = (
    <>
      <div className="flex flex-col gap-2">
        <span className="font-sans text-label-md text-on-surface">Category</span>
        <div className="flex flex-col gap-1.5">
          <label className="flex cursor-pointer items-center gap-2 font-sans text-body-sm text-on-surface">
            <input
              type="radio"
              name="diagnostic-category-filter"
              checked={category === "all"}
              onChange={() => {
                setCategory("all");
                setPage(1);
              }}
              className="accent-deep-teal"
            />
            All categories
          </label>
          {categories.map((item) => (
            <label
              key={item.key}
              className="flex cursor-pointer items-center gap-2 font-sans text-body-sm text-on-surface"
            >
              <input
                type="radio"
                name="diagnostic-category-filter"
                checked={category === item.key}
                onChange={() => {
                  setCategory(item.key);
                  setPage(1);
                }}
                className="accent-deep-teal"
              />
              {item.label}
            </label>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <span className="font-sans text-label-md text-on-surface">Collection</span>
        <label className="flex cursor-pointer items-center gap-2 font-sans text-body-sm text-on-surface">
          <input
            type="checkbox"
            checked={homeCollection === "true"}
            onChange={(event) => {
              setHomeCollection(event.target.checked ? "true" : "all");
              setPage(1);
            }}
            className="accent-deep-teal"
          />
          Home collection available
        </label>
      </div>
    </>
  );

  return (
    <div className="flex flex-col gap-5">
      {/* Search + sort */}
      <div className="rounded-xl border border-outline bg-surface p-3 shadow-soft">
        <div className="grid grid-cols-1 gap-2 md:grid-cols-12 md:items-center">
          <div className="px-3 py-2 md:col-span-8 md:border-r md:border-outline">
            <label className="flex flex-col gap-1">
              <span className="font-sans text-label-sm text-on-surface-variant">
                Search diagnostic test
              </span>
              <div className="flex items-center gap-2">
                <Search className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <input
                  type="search"
                  value={search}
                  onChange={(event) => {
                    setSearch(event.target.value);
                    setPage(1);
                  }}
                  placeholder="CBC, lipid profile, X-ray..."
                  className="w-full border-0 bg-transparent p-0 font-sans text-body-md text-on-surface placeholder:text-secondary-text focus:outline-none focus:ring-0"
                />
              </div>
            </label>
          </div>
          <div className="px-3 py-2 md:col-span-4">
            <label className="flex flex-col gap-1">
              <span className="font-sans text-label-sm text-on-surface-variant">Sort by</span>
              <select
                value={sort}
                onChange={(event) => {
                  setSort(event.target.value as (typeof SORTS)[number]["value"]);
                  setPage(1);
                }}
                className="w-full border-0 bg-transparent p-0 font-sans text-body-md text-on-surface focus:outline-none focus:ring-0"
              >
                {SORTS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      </div>

      {/* Mobile filter trigger */}
      <div className="flex items-center gap-2 md:hidden">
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
        {/* Desktop filters */}
        <aside className="hidden flex-col gap-5 rounded-xl border border-outline bg-surface p-5 lg:col-span-3 lg:flex">
          <div className="flex items-center justify-between">
            <span className="font-display text-title-md text-on-surface">Filters</span>
            {activeFilters.length > 0 ? (
              <button
                type="button"
                onClick={resetAll}
                className="font-sans text-label-md text-deep-teal hover:underline"
              >
                Reset
              </button>
            ) : null}
          </div>
          {filterControls}
        </aside>

        {/* Results */}
        <div className="flex min-w-0 flex-col gap-4 lg:col-span-9">
          {activeFilters.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2">
              {activeFilters.map((label) => (
                <span
                  key={label}
                  className="rounded-full border border-mint-accent bg-soft-mint px-3 py-1 font-sans text-label-md text-deep-teal"
                >
                  {label}
                </span>
              ))}
              <button
                type="button"
                onClick={resetAll}
                className="font-sans text-label-md text-deep-teal hover:underline"
              >
                Clear all
              </button>
            </div>
          ) : null}

          {servicesQuery.isLoading ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }).map((_, index) => (
                <Skeleton key={index} className="h-56 rounded-xl" />
              ))}
            </div>
          ) : servicesQuery.isError ? (
            <ErrorState
              message={getApiErrorMessage(servicesQuery.error)}
              onRetry={() => void servicesQuery.refetch()}
            />
          ) : services.length === 0 ? (
            <EmptyState
              title="No diagnostic tests found"
              description="Try a different category or clear the filters."
              action={
                <button
                  type="button"
                  onClick={resetAll}
                  className="mt-2 rounded-full bg-deep-teal px-5 py-2.5 font-sans text-label-lg text-on-primary"
                >
                  Clear filters
                </button>
              }
            />
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {services.map((service) => (
                  <article
                    key={service.id}
                    className="flex h-full flex-col justify-between gap-3 rounded-xl border border-outline bg-surface p-5 shadow-soft transition-shadow hover:shadow-card"
                  >
                    <div className="flex flex-col gap-2">
                      <div className="flex items-start justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-soft-mint px-2.5 py-1 font-sans text-label-sm text-deep-teal">
                          <FlaskConical className="h-3 w-3" aria-hidden="true" />
                          {service.categoryLabel}
                        </span>
                        <span className="font-display text-title-md tabular-nums text-deep-teal">
                          {formatCurrency(service.price)}
                        </span>
                      </div>
                      <h3 className="font-display text-title-lg text-on-surface">{service.name}</h3>
                      {service.description ? (
                        <p className="font-sans text-body-sm text-on-surface-variant">
                          {service.description}
                        </p>
                      ) : null}
                      {service.facilityName ? (
                        <p className="inline-flex items-start gap-1 font-sans text-body-sm text-on-surface-variant">
                          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          {service.facilityName}
                          {service.facilityCity ? `, ${service.facilityCity}` : ""}
                        </p>
                      ) : null}
                      {service.turnaroundHours ? (
                        <p className="font-sans text-label-md text-on-surface-variant">
                          Report in ~{service.turnaroundHours}h
                        </p>
                      ) : null}
                      {service.homeCollectionAvailable ? (
                        <p className="inline-flex items-center gap-1 font-sans text-label-md text-deep-teal">
                          <Home className="h-3.5 w-3.5" aria-hidden="true" />
                          Home collection
                          {service.homeCollectionCharge !== null
                            ? ` (+${formatCurrency(service.homeCollectionCharge)})`
                            : ""}
                        </p>
                      ) : null}
                    </div>
                    <button
                      type="button"
                      onClick={() => setBookingService(service)}
                      className="w-full rounded-full bg-deep-teal py-2.5 font-sans text-label-md text-on-primary transition-colors hover:bg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                    >
                      Book test
                    </button>
                  </article>
                ))}
              </div>

              {totalPages > 1 ? (
                <Pagination page={page} limit={9} total={total} onPageChange={setPage} />
              ) : null}
            </>
          )}
        </div>
      </div>

      {/* Mobile filter sheet */}
      {sheetOpen ? (
        <div className="fixed inset-0 z-50 flex flex-col justify-end bg-midnight-navy/50 lg:hidden">
          <div className="flex max-h-[85dvh] flex-col gap-4 overflow-y-auto rounded-t-2xl bg-surface p-5">
            <div className="flex items-center justify-between">
              <span className="font-display text-title-lg text-on-surface">Filters</span>
              <button
                type="button"
                onClick={() => setSheetOpen(false)}
                className="rounded-full border border-outline px-4 py-1.5 font-sans text-label-md text-on-surface"
              >
                Done
              </button>
            </div>
            {filterControls}
            <button
              type="button"
              onClick={() => {
                resetAll();
                setSheetOpen(false);
              }}
              className="rounded-full border border-outline py-2.5 font-sans text-label-lg text-on-surface"
            >
              Reset all
            </button>
          </div>
        </div>
      ) : null}

      {bookingService ? (
        <DiagnosticBookingDialog
          service={bookingService}
          open={Boolean(bookingService)}
          onOpenChange={(open) => {
            if (!open) setBookingService(null);
          }}
        />
      ) : null}
    </div>
  );
}
