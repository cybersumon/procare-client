"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Info, Search, Stethoscope } from "lucide-react";

import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { operatorFacilitiesApi } from "@/lib/api/facilities";
import { operatorApi } from "@/lib/api/operator";
import { useAuth } from "@/lib/auth/session";
import { countDoctorsByDepartment } from "@/lib/operator";

export default function OperatorDepartmentsPage() {
  const { user } = useAuth();
  const [search, setSearch] = useState("");
  const [facilityFilter, setFacilityFilter] = useState("all");

  const facilitiesQuery = useQuery({
    queryKey: ["operator-facilities"],
    queryFn: () => operatorFacilitiesApi.list(),
    enabled: user?.role === "operator",
  });

  const facilities = useMemo(() => facilitiesQuery.data?.data ?? [], [facilitiesQuery.data]);

  // প্রতিটি assigned facility-র department + affiliated doctor list।
  const profilesQuery = useQuery({
    queryKey: ["operator-facility-profiles", facilities.map((item) => item.id)],
    queryFn: async () => {
      const results = await Promise.all(
        facilities.map(async (facility) => {
          try {
            const response = await operatorApi.facilityProfile(facility.id);
            return {
              facilityId: facility.id,
              facilityName: facility.name,
              departments: response.data.departments,
              doctors: response.data.doctors,
            };
          } catch {
            return {
              facilityId: facility.id,
              facilityName: facility.name,
              departments: [],
              doctors: [],
            };
          }
        }),
      );
      return results;
    },
    enabled: facilities.length > 0,
    retry: false,
  });

  const departmentRows = useMemo(() => {
    const profiles = profilesQuery.data ?? [];
    const rows: Array<{
      key: string;
      facilityId: string;
      facilityName: string;
      specialty: string;
      doctorCount: number;
    }> = [];
    for (const profile of profiles) {
      if (facilityFilter !== "all" && profile.facilityId !== facilityFilter) continue;
      const counts = countDoctorsByDepartment(profile.departments, profile.doctors);
      for (const department of counts) {
        rows.push({
          key: `${profile.facilityId}-${department.id}`,
          facilityId: profile.facilityId,
          facilityName: profile.facilityName,
          specialty: department.specialty,
          doctorCount: department.doctorCount,
        });
      }
    }
    return rows.sort((a, b) => a.specialty.localeCompare(b.specialty));
  }, [profilesQuery.data, facilityFilter]);

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!needle) return departmentRows;
    return departmentRows.filter((row) =>
      `${row.specialty} ${row.facilityName}`.toLowerCase().includes(needle),
    );
  }, [departmentRows, search]);

  if (user && user.role !== "operator") {
    return <ErrorState message="This page is available to facility operators only." />;
  }

  const isLoading = facilitiesQuery.isLoading || (facilities.length > 0 && profilesQuery.isLoading);
  const isError = facilitiesQuery.isError || profilesQuery.isError;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
          Department Management
        </h1>
        <p className="font-sans text-body-md text-on-surface-variant">
          Clinical departments across your assigned facilities.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-mint-accent bg-soft-mint px-4 py-3">
        <span className="flex items-start gap-2 font-sans text-body-sm text-deep-teal">
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          Public department additions or structural changes require admin approval via Change
          Requests. Direct inline editing is not supported.
        </span>
        <span className="shrink-0 rounded-full border border-mint-accent bg-surface px-2.5 py-0.5 font-sans text-label-md text-deep-teal">
          Admin-Controlled
        </span>
      </div>

      {/* Search & facility selector */}
      <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-4 lg:flex-row lg:items-center lg:justify-between">
        <label className="relative w-full lg:w-80">
          <span className="sr-only">Search departments</span>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-on-surface-variant"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search departments..."
            className="w-full rounded-full border border-outline bg-background py-2 pl-9 pr-4 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </label>
        <label className="flex items-center gap-2">
          <span className="sr-only">Filter by facility</span>
          <select
            value={facilityFilter}
            onChange={(event) => setFacilityFilter(event.target.value)}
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
          <Skeleton className="h-48 rounded-2xl" />
          <Skeleton className="h-48 rounded-2xl" />
          <Skeleton className="h-48 rounded-2xl" />
        </div>
      ) : isError ? (
        <ErrorState
          message={getApiErrorMessage(facilitiesQuery.error ?? profilesQuery.error)}
          onRetry={() => {
            void facilitiesQuery.refetch();
            void profilesQuery.refetch();
          }}
        />
      ) : facilities.length === 0 ? (
        <EmptyState
          title="No assigned facilities"
          description="Departments appear once you have an active facility assignment."
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No departments found"
          description="Try a different search term or facility filter."
        />
      ) : (
        <section className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((row) => (
            <article
              key={row.key}
              className="flex flex-col gap-3 rounded-2xl border border-outline bg-surface p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-soft-mint text-deep-teal">
                  <Stethoscope className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="rounded-full bg-soft-mint px-2.5 py-0.5 font-sans text-label-md text-deep-teal">
                  Active
                </span>
              </div>
              <h2 className="font-display text-title-md text-on-surface">{row.specialty}</h2>
              <p className="font-sans text-body-sm text-on-surface-variant">{row.facilityName}</p>
              <div className="grid grid-cols-2 gap-2 border-t border-outline pt-3 font-sans text-body-sm">
                <div>
                  <span className="text-on-surface-variant">Doctors: </span>
                  <span className="font-sans text-label-md tabular-nums text-on-surface">
                    {row.doctorCount}
                  </span>
                </div>
                <div>
                  <span className="text-on-surface-variant">Facility: </span>
                  <span className="font-sans text-label-md text-on-surface">
                    {row.facilityName.split(" ")[0]}
                  </span>
                </div>
              </div>
              <div className="mt-auto flex items-center gap-2 pt-2">
                <Link
                  href="/dashboard/operator/doctors"
                  className="flex-1 rounded-full bg-deep-teal py-2 text-center font-sans text-label-md text-on-primary transition-colors hover:bg-primary"
                >
                  View Doctors
                </Link>
                <Link
                  href={`/dashboard/operator/facilities/${row.facilityId}#request-change`}
                  className="whitespace-nowrap rounded-full border border-outline px-4 py-2 font-sans text-label-md text-on-surface transition-colors hover:bg-surface-container"
                >
                  Request Edit
                </Link>
              </div>
            </article>
          ))}
        </section>
      )}

      <p className="font-sans text-body-sm text-on-surface-variant">
        Department records are managed by Platform Administrators. Operators can request changes
        through the facility change-request workflow.
      </p>
    </div>
  );
}
