"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Search, ShieldCheck, Stethoscope } from "lucide-react";

import { Pagination } from "@/components/ui/pagination";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { operatorFacilitiesApi } from "@/lib/api/facilities";
import { operatorApi } from "@/lib/api/operator";
import { useAuth } from "@/lib/auth/session";
import { mergeAffiliatedDoctors } from "@/lib/operator";
import { isOptimizableImage } from "@/lib/media";
import { formatCurrency } from "@/lib/utils";

const PAGE_SIZE = 9;

export default function OperatorDoctorsPage() {
  const { user } = useAuth();
  const [search, setSearch] = useState("");
  const [facilityFilter, setFacilityFilter] = useState("all");
  const [page, setPage] = useState(1);

  const facilitiesQuery = useQuery({
    queryKey: ["operator-facilities"],
    queryFn: () => operatorFacilitiesApi.list(),
    enabled: user?.role === "operator",
  });

  const facilities = useMemo(() => facilitiesQuery.data?.data ?? [], [facilitiesQuery.data]);

  // প্রতিটি assigned facility-র affiliated doctor list (backend membership যাচাই করে)।
  const doctorsQuery = useQuery({
    queryKey: ["operator-affiliated-doctors", facilities.map((item) => item.id)],
    queryFn: async () => {
      const results = await Promise.all(
        facilities.map(async (facility) => {
          try {
            const response = await operatorApi.facilityDoctors(facility.id);
            return { facilityId: facility.id, facilityName: facility.name, doctors: response.data };
          } catch {
            return { facilityId: facility.id, facilityName: facility.name, doctors: [] };
          }
        }),
      );
      return results;
    },
    enabled: facilities.length > 0,
    retry: false,
  });

  const affiliations = useMemo(
    () => mergeAffiliatedDoctors(doctorsQuery.data ?? []),
    [doctorsQuery.data],
  );

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return affiliations.filter((item) => {
      if (facilityFilter !== "all" && !item.facilities.some((f) => f.id === facilityFilter)) {
        return false;
      }
      if (needle) {
        const haystack = `${item.doctor.name} ${item.doctor.specialty} ${item.doctor.qualifications}`.toLowerCase();
        if (!haystack.includes(needle)) return false;
      }
      return true;
    });
  }, [affiliations, search, facilityFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  if (user && user.role !== "operator") {
    return <ErrorState message="This page is available to facility operators only." />;
  }

  const isLoading = facilitiesQuery.isLoading || (facilities.length > 0 && doctorsQuery.isLoading);
  const isError = facilitiesQuery.isError || doctorsQuery.isError;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
          Affiliated Doctors
        </h1>
        <p className="font-sans text-body-md text-on-surface-variant">
          Specialists affiliated with your assigned facilities.
        </p>
      </div>

      <div className="flex items-start gap-2 rounded-xl border border-mint-accent bg-soft-mint px-4 py-3">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-deep-teal" aria-hidden="true" />
        <span className="font-sans text-body-sm text-deep-teal">
          Doctor affiliations and revocations are admin-controlled. Operators can view affiliated
          specialists and their facility schedules.
        </span>
      </div>

      {/* Search & filters */}
      <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-4 lg:flex-row lg:items-center lg:justify-between">
        <label className="relative w-full lg:w-80">
          <span className="sr-only">Search affiliated doctors</span>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-on-surface-variant"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="Search doctor or specialty..."
            className="w-full rounded-full border border-outline bg-background py-2 pl-9 pr-4 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </label>
        <label className="flex items-center gap-2">
          <span className="sr-only">Filter by facility</span>
          <select
            value={facilityFilter}
            onChange={(event) => {
              setFacilityFilter(event.target.value);
              setPage(1);
            }}
            className="rounded-full border border-outline bg-surface px-4 py-2 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
          >
            <option value="all">All facilities</option>
            {facilities.map((facility) => (
              <option key={facility.id} value={facility.id}>
                {facility.name}
              </option>
            ))}
          </select>
        </label>
      </section>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <Skeleton className="h-56 rounded-2xl" />
          <Skeleton className="h-56 rounded-2xl" />
          <Skeleton className="h-56 rounded-2xl" />
        </div>
      ) : isError ? (
        <ErrorState
          message={getApiErrorMessage(facilitiesQuery.error ?? doctorsQuery.error)}
          onRetry={() => {
            void facilitiesQuery.refetch();
            void doctorsQuery.refetch();
          }}
        />
      ) : facilities.length === 0 ? (
        <EmptyState
          title="No assigned facilities"
          description="Affiliated doctors appear once you have an active facility assignment."
        />
      ) : pageItems.length === 0 ? (
        <EmptyState
          title="No affiliated doctors found"
          description="Try a different search term or facility filter."
        />
      ) : (
        <>
          <section className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {pageItems.map(({ doctor, facilities: doctorFacilities }) => (
              <article
                key={doctor.id}
                className="flex flex-col gap-3 rounded-2xl border border-outline bg-surface p-5"
              >
                <div className="flex items-center gap-3">
                  {isOptimizableImage(doctor.avatarUrl) ? (
                    <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-full border border-mint-accent bg-soft-mint">
                      <Image
                        src={doctor.avatarUrl as string}
                        alt={doctor.name}
                        fill
                        sizes="56px"
                        className="object-cover"
                      />
                    </span>
                  ) : (
                    <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-mint-accent bg-soft-mint text-deep-teal">
                      <Stethoscope className="h-6 w-6" aria-hidden="true" />
                    </span>
                  )}
                  <div className="flex min-w-0 flex-col">
                    <h2 className="truncate font-display text-title-md text-on-surface">
                      {doctor.name}
                    </h2>
                    <span className="truncate font-sans text-body-sm text-deep-teal">
                      {doctor.specialty}
                    </span>
                    <span className="truncate font-sans text-body-sm text-on-surface-variant">
                      {doctor.qualifications}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-sans text-label-md ${
                      doctor.verifiedBadge
                        ? "bg-soft-mint text-deep-teal"
                        : "border border-outline bg-background text-on-surface-variant"
                    }`}
                  >
                    {doctor.verifiedBadge ? "BM&DC Verified" : "Not verified"}
                  </span>
                  <span className="font-sans text-label-md tabular-nums text-on-surface">
                    {formatCurrency(doctor.consultationFee)}
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {doctorFacilities.map((facility) => (
                    <span
                      key={facility.id}
                      className="rounded-full border border-outline bg-background px-2.5 py-0.5 font-sans text-label-sm text-on-surface-variant"
                    >
                      {facility.name}
                    </span>
                  ))}
                </div>

                <Link
                  href={`/dashboard/operator/doctors/${doctor.id}`}
                  className="mt-auto rounded-full bg-deep-teal py-2 text-center font-sans text-label-md text-on-primary transition-colors hover:bg-primary"
                >
                  View Doctor
                </Link>
              </article>
            ))}
          </section>

          <Pagination
            page={safePage}
            limit={PAGE_SIZE}
            total={filtered.length}
            onPageChange={setPage}
          />
        </>
      )}
    </div>
  );
}
