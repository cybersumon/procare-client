"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Building2, Search, ShieldCheck } from "lucide-react";

import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { operatorFacilitiesApi } from "@/lib/api/facilities";
import { useAuth } from "@/lib/auth/session";
import { getFacilityTypeLabel, isOptimizableImage } from "@/lib/media";

type TypeFilter = "all" | "hospital" | "clinic" | "diagnostic_center";

const TYPE_FILTERS: Array<{ key: TypeFilter; label: string }> = [
  { key: "all", label: "All types" },
  { key: "hospital", label: "Hospital" },
  { key: "clinic", label: "Clinic" },
  { key: "diagnostic_center", label: "Diagnostic Center" },
];

export default function OperatorFacilitiesPage() {
  const { user } = useAuth();
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");

  const facilitiesQuery = useQuery({
    queryKey: ["operator-facilities"],
    queryFn: () => operatorFacilitiesApi.list(),
    enabled: user?.role === "operator",
  });

  const facilities = useMemo(() => facilitiesQuery.data?.data ?? [], [facilitiesQuery.data]);

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return facilities.filter((facility) => {
      if (typeFilter !== "all" && facility.type !== typeFilter) return false;
      if (needle) {
        const haystack = `${facility.name} ${facility.city} ${facility.address}`.toLowerCase();
        if (!haystack.includes(needle)) return false;
      }
      return true;
    });
  }, [facilities, search, typeFilter]);

  if (user && user.role !== "operator") {
    return <ErrorState message="This page is available to facility operators only." />;
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
          My Assigned Facilities
        </h1>
        <p className="font-sans text-body-md text-on-surface-variant">
          {facilities.length} active assignment{facilities.length === 1 ? "" : "s"}
        </p>
      </div>

      <div className="flex items-start gap-2 rounded-xl border border-mint-accent bg-soft-mint px-4 py-3">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-deep-teal" aria-hidden="true" />
        <span className="font-sans text-body-sm text-deep-teal">
          Facility assignments are granted by Platform Administrators. Operators cannot self-assign
          to additional facilities.
        </span>
      </div>

      {/* Search & filters */}
      <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-4 lg:flex-row lg:items-center lg:justify-between">
        <label className="relative w-full lg:w-80">
          <span className="sr-only">Search assigned facilities</span>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-on-surface-variant"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search facility name or city..."
            className="w-full rounded-full border border-outline bg-background py-2 pl-9 pr-4 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </label>
        <div
          className="flex items-center gap-1 overflow-x-auto"
          role="tablist"
          aria-label="Filter facilities by type"
        >
          {TYPE_FILTERS.map((item) => {
            const active = typeFilter === item.key;
            return (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTypeFilter(item.key)}
                className={`shrink-0 rounded-full px-4 py-1.5 font-sans text-label-md transition-colors ${
                  active
                    ? "bg-deep-teal text-on-primary"
                    : "text-on-surface-variant hover:bg-surface-container"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </section>

      {facilitiesQuery.isLoading ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Skeleton className="h-80 w-full rounded-2xl" />
          <Skeleton className="h-80 w-full rounded-2xl" />
        </div>
      ) : facilitiesQuery.isError ? (
        <ErrorState
          message={getApiErrorMessage(facilitiesQuery.error)}
          onRetry={() => void facilitiesQuery.refetch()}
        />
      ) : facilities.length === 0 ? (
        <EmptyState
          title="No Assigned Facilities"
          description="Contact a ProCare Platform Administrator to receive an active facility operator assignment."
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No matching facilities"
          description="Try a different search term or facility type."
        />
      ) : (
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {filtered.map((facility) => (
            <article
              key={facility.id}
              className="flex flex-col overflow-hidden rounded-2xl border border-outline bg-surface"
            >
              {isOptimizableImage(facility.imageUrl) ? (
                <span className="relative h-36 w-full lg:h-48">
                  <Image
                    src={facility.imageUrl as string}
                    alt={facility.name}
                    fill
                    sizes="(max-width: 1024px) 100vw, 50vw"
                    className="object-cover"
                  />
                </span>
              ) : (
                <span className="flex h-36 w-full items-center justify-center bg-surface-container text-deep-teal lg:h-48">
                  <Building2 className="h-10 w-10" aria-hidden="true" />
                </span>
              )}

              <div className="flex flex-1 flex-col gap-4 p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 flex-col">
                    <span className="font-sans text-label-md text-deep-teal">
                      {getFacilityTypeLabel(facility.type)}
                    </span>
                    <h2 className="font-display text-title-md text-on-surface">{facility.name}</h2>
                    <p className="font-sans text-body-sm text-on-surface-variant">
                      {facility.address}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span className="rounded-full border border-mint-accent bg-soft-mint px-2.5 py-0.5 font-sans text-label-md text-deep-teal">
                      Active Assignment
                    </span>
                    <span className="font-sans text-body-sm text-on-surface-variant">
                      Facility: {facility.status === "active" ? "Active" : "Suspended"}
                    </span>
                  </div>
                </div>

                <div className="mt-auto flex items-center gap-2 pt-2">
                  <Link
                    href={`/dashboard/operator/facilities/${facility.id}`}
                    className="flex-1 rounded-full bg-deep-teal py-2 text-center font-sans text-label-md text-on-primary transition-colors hover:bg-primary"
                  >
                    Manage Facility
                  </Link>
                  <Link
                    href={`/facilities/${facility.id}`}
                    className="rounded-full border border-outline px-4 py-2 font-sans text-label-md text-on-surface transition-colors hover:bg-surface-container"
                  >
                    View Public Profile
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </section>
      )}
    </div>
  );
}
