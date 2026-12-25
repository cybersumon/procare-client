"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { Building2, Plus, Search } from "lucide-react";

import { PatientStatusPill } from "@/components/patient/patient-ui";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Pagination } from "@/components/ui/pagination";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { adminFacilitiesApi } from "@/lib/api/facilities";
import type { Facility } from "@/lib/api/types";
import { useAuth } from "@/lib/auth/session";
import { facilityTypeLabel } from "@/lib/admin";
import { isOptimizableImage } from "@/lib/media";

type TypeFilter = "all" | "hospital" | "clinic" | "diagnostic_center";
type StatusFilter = "all" | "active" | "suspended";

const TYPE_FILTERS: Array<{ key: TypeFilter; label: string }> = [
  { key: "all", label: "All" },
  { key: "hospital", label: "Hospitals" },
  { key: "clinic", label: "Clinics" },
  { key: "diagnostic_center", label: "Diagnostic Centers" },
];

const STATUS_FILTERS: Array<{ key: StatusFilter; label: string }> = [
  { key: "all", label: "All Status" },
  { key: "active", label: "Active" },
  { key: "suspended", label: "Suspended" },
];

export default function AdminFacilitiesPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [type, setType] = useState<TypeFilter>("all");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [page, setPage] = useState(1);
  const [statusTarget, setStatusTarget] = useState<{
    facility: Facility;
    next: "active" | "suspended";
  } | null>(null);

  const query = {
    page,
    limit: 10,
    ...(search.trim() ? { search: search.trim() } : {}),
    ...(type === "all" ? {} : { type }),
    ...(status === "all" ? {} : { status }),
  };

  const facilitiesQuery = useQuery({
    queryKey: ["admin-facilities", query],
    queryFn: () => adminFacilitiesApi.list(query),
    enabled: user?.role === "admin",
  });

  const statusMutation = useMutation({
    mutationFn: (target: { facility: Facility; next: "active" | "suspended" }) =>
      adminFacilitiesApi.setStatus(target.facility.id, target.next),
    onSuccess: () => {
      toast.success("Facility status updated.");
      setStatusTarget(null);
      void queryClient.invalidateQueries({ queryKey: ["admin-facilities"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-count"] });
    },
    onError: (error) => {
      setStatusTarget(null);
      toast.error(getApiErrorMessage(error));
    },
  });

  if (user && user.role !== "admin") {
    return <ErrorState message="This page is available to administrators only." />;
  }

  const facilities = facilitiesQuery.data?.data ?? [];
  const total = facilitiesQuery.data?.total ?? 0;
  const limit = facilitiesQuery.data?.limit ?? 10;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
            Healthcare Facilities
          </h1>
          <p className="font-sans text-body-md text-on-surface-variant">
            {facilitiesQuery.isLoading
              ? "Loading facilities…"
              : facilitiesQuery.isError
                ? "Facilities unavailable"
                : `${total} registered facilit${total === 1 ? "y" : "ies"}`}
          </p>
        </div>
        <Link
          href="/dashboard/admin/facilities/new"
          className="inline-flex items-center gap-1.5 rounded-full bg-deep-teal px-5 py-2.5 font-sans text-label-lg text-on-primary transition-colors hover:bg-primary"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add Facility
        </Link>
      </div>

      <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-4">
        <div className="flex items-center gap-1 overflow-x-auto" role="tablist" aria-label="Filter by facility type">
          {TYPE_FILTERS.map((item) => {
            const active = type === item.key;
            return (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setType(item.key);
                  setPage(1);
                }}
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
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-1 overflow-x-auto" role="tablist" aria-label="Filter by facility status">
            {STATUS_FILTERS.map((item) => {
              const active = status === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setStatus(item.key);
                    setPage(1);
                  }}
                  className={`shrink-0 rounded-full border px-3 py-1 font-sans text-label-md transition-colors ${
                    active
                      ? "border-deep-teal bg-soft-mint text-deep-teal"
                      : "border-outline text-on-surface-variant hover:bg-surface-container"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
          <label className="relative w-full lg:w-72">
            <span className="sr-only">Search facilities</span>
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
              placeholder="Search facility name..."
              className="w-full rounded-full border border-outline bg-background py-1.5 pl-9 pr-4 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </label>
        </div>
      </section>

      {facilitiesQuery.isLoading ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-20 w-full rounded-xl" />
          <Skeleton className="h-20 w-full rounded-xl" />
        </div>
      ) : facilitiesQuery.isError ? (
        <ErrorState
          message={getApiErrorMessage(facilitiesQuery.error)}
          onRetry={() => void facilitiesQuery.refetch()}
        />
      ) : facilities.length === 0 ? (
        <EmptyState
          title="No facilities found"
          description="Try a different search term or filter, or add a new facility."
        />
      ) : (
        <>
          {/* Desktop table */}
          <section className="hidden overflow-hidden rounded-xl border border-outline bg-surface lg:block">
            <table className="w-full border-collapse text-left">
              <thead className="border-b border-outline bg-background">
                <tr>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Facility</th>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Type</th>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Location</th>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Status</th>
                  <th className="px-5 py-3 text-right font-sans text-label-md text-on-surface-variant">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline">
                {facilities.map((facility) => (
                  <tr key={facility.id}>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <span className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-outline bg-surface-container">
                          {isOptimizableImage(facility.imageUrl ?? facility.logoUrl) ? (
                            <Image
                              src={(facility.imageUrl ?? facility.logoUrl) as string}
                              alt={facility.name}
                              fill
                              sizes="44px"
                              className="object-cover"
                            />
                          ) : (
                            <Building2 className="h-5 w-5 text-deep-teal" aria-hidden="true" />
                          )}
                        </span>
                        <div className="flex min-w-0 flex-col">
                          <span className="truncate font-sans text-label-lg text-on-surface">
                            {facility.name}
                          </span>
                          <span className="truncate font-sans text-body-sm text-on-surface-variant">
                            {facility.phone ?? "No phone"}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4 font-sans text-body-sm text-on-surface">
                      {facilityTypeLabel(facility.type)}
                    </td>
                    <td className="px-5 py-4 font-sans text-body-sm text-on-surface">
                      {facility.city}
                    </td>
                    <td className="px-5 py-4">
                      <PatientStatusPill
                        label={facility.status === "active" ? "Active" : "Suspended"}
                        tone={facility.status === "active" ? "success" : "danger"}
                      />
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        <Link
                          href={`/dashboard/admin/facilities/${facility.id}`}
                          className="whitespace-nowrap rounded-full bg-deep-teal px-4 py-1.5 font-sans text-label-md text-on-primary transition-colors hover:bg-primary"
                        >
                          Manage
                        </Link>
                        <Link
                          href={`/dashboard/admin/facilities/${facility.id}/edit`}
                          className="whitespace-nowrap rounded-full border border-outline px-4 py-1.5 font-sans text-label-md text-on-surface transition-colors hover:bg-surface-container"
                        >
                          Edit
                        </Link>
                        <button
                          type="button"
                          onClick={() =>
                            setStatusTarget({
                              facility,
                              next: facility.status === "active" ? "suspended" : "active",
                            })
                          }
                          className={`whitespace-nowrap rounded-full border px-4 py-1.5 font-sans text-label-md transition-colors ${
                            facility.status === "active"
                              ? "border-error/40 text-error hover:bg-surface-container"
                              : "border-outline text-on-surface hover:bg-surface-container"
                          }`}
                        >
                          {facility.status === "active" ? "Suspend" : "Activate"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          {/* Mobile cards */}
          <div className="flex flex-col gap-3 lg:hidden">
            {facilities.map((facility) => (
              <article
                key={facility.id}
                className="flex flex-col gap-2 rounded-xl border border-outline bg-surface p-4"
              >
                <div className="flex items-center gap-3">
                  <span className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-outline bg-surface-container">
                    {isOptimizableImage(facility.imageUrl ?? facility.logoUrl) ? (
                      <Image
                        src={(facility.imageUrl ?? facility.logoUrl) as string}
                        alt={facility.name}
                        fill
                        sizes="44px"
                        className="object-cover"
                      />
                    ) : (
                      <Building2 className="h-5 w-5 text-deep-teal" aria-hidden="true" />
                    )}
                  </span>
                  <div className="flex min-w-0 flex-col">
                    <span className="truncate font-sans text-label-lg text-on-surface">
                      {facility.name}
                    </span>
                    <span className="truncate font-sans text-body-sm text-on-surface-variant">
                      {facilityTypeLabel(facility.type)} • {facility.city}
                    </span>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <PatientStatusPill
                    label={facility.status === "active" ? "Active" : "Suspended"}
                    tone={facility.status === "active" ? "success" : "danger"}
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <Link
                    href={`/dashboard/admin/facilities/${facility.id}`}
                    className="rounded-full bg-deep-teal px-4 py-1.5 font-sans text-label-md text-on-primary"
                  >
                    Manage
                  </Link>
                  <Link
                    href={`/dashboard/admin/facilities/${facility.id}/edit`}
                    className="rounded-full border border-outline px-4 py-1.5 font-sans text-label-md text-on-surface"
                  >
                    Edit
                  </Link>
                  <button
                    type="button"
                    onClick={() =>
                      setStatusTarget({
                        facility,
                        next: facility.status === "active" ? "suspended" : "active",
                      })
                    }
                    className={`rounded-full border px-4 py-1.5 font-sans text-label-md ${
                      facility.status === "active"
                        ? "border-error/40 text-error"
                        : "border-outline text-on-surface"
                    }`}
                  >
                    {facility.status === "active" ? "Suspend" : "Activate"}
                  </button>
                </div>
              </article>
            ))}
          </div>

          <Pagination page={page} limit={limit} total={total} onPageChange={setPage} />
        </>
      )}

      <ConfirmDialog
        open={Boolean(statusTarget)}
        onOpenChange={(open) => {
          if (!open) setStatusTarget(null);
        }}
        title={statusTarget?.next === "suspended" ? "Suspend facility" : "Activate facility"}
        description={
          statusTarget?.next === "suspended"
            ? `${statusTarget.facility.name} will be suspended and hidden from public discovery.`
            : `${statusTarget?.facility.name ?? "Facility"} will become active again.`
        }
        confirmLabel={statusTarget?.next === "suspended" ? "Suspend" : "Activate"}
        destructive={statusTarget?.next === "suspended"}
        isPending={statusMutation.isPending}
        onConfirm={() => {
          if (statusTarget) statusMutation.mutate(statusTarget);
        }}
      />
    </div>
  );
}
