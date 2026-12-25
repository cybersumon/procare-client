"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";

import { PatientStatusPill } from "@/components/patient/patient-ui";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { operatorFacilitiesApi } from "@/lib/api/facilities";
import type { FacilityChangeRequest } from "@/lib/api/types";
import { useAuth } from "@/lib/auth/session";
import { formatDhakaDateTime } from "@/lib/booking";

type StatusFilter = "all" | "pending" | "approved" | "rejected";

const FILTERS: Array<{ key: StatusFilter; label: string }> = [
  { key: "all", label: "All" },
  { key: "pending", label: "Pending" },
  { key: "approved", label: "Approved" },
  { key: "rejected", label: "Rejected" },
];

function requestTone(status: string): "success" | "neutral" | "danger" | "muted" {
  if (status === "approved") return "success";
  if (status === "rejected") return "danger";
  if (status === "pending") return "neutral";
  return "muted";
}

function requestStatusLabel(status: string): string {
  if (status === "approved") return "Approved";
  if (status === "rejected") return "Rejected";
  if (status === "pending") return "Pending Review";
  return status;
}

function summarizeChanges(request: FacilityChangeRequest): string {
  const keys = Object.keys(request.proposedChanges ?? {});
  if (keys.length === 0) return "No field changes recorded";
  return keys
    .slice(0, 3)
    .map((key) => key.charAt(0).toUpperCase() + key.slice(1))
    .join(", ") + (keys.length > 3 ? ` +${keys.length - 3} more` : "");
}

export default function OperatorChangeRequestsPage() {
  const { user } = useAuth();
  const [facilityId, setFacilityId] = useState("all");
  const [status, setStatus] = useState<StatusFilter>("all");

  const facilitiesQuery = useQuery({
    queryKey: ["operator-facilities"],
    queryFn: () => operatorFacilitiesApi.list(),
    enabled: user?.role === "operator",
  });

  const facilities = useMemo(() => facilitiesQuery.data?.data ?? [], [facilitiesQuery.data]);

  // প্রতিটি assigned facility-র change request আলাদা query-তে আনি, তারপর merge করি।
  const requestsQueries = useQuery({
    queryKey: ["operator-change-requests", facilities.map((item) => item.id).join(",")],
    queryFn: async () => {
      const results = await Promise.all(
        facilities.map(async (facility) => {
          const response = await operatorFacilitiesApi.changeRequests(facility.id, { limit: 50 });
          return response.data.map((request) => ({
            ...request,
            facilityName: facility.name,
          }));
        }),
      );
      return results.flat();
    },
    enabled: facilities.length > 0,
  });

  if (user && user.role !== "operator") {
    return <ErrorState message="This page is available to facility operators only." />;
  }

  const allRequests = requestsQueries.data ?? [];
  const visibleRequests = allRequests
    .filter((request) => (facilityId === "all" ? true : request.facilityId === facilityId))
    .filter((request) => (status === "all" ? true : request.status === status))
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));

  const isLoading = facilitiesQuery.isLoading || (facilities.length > 0 && requestsQueries.isLoading);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
            Facility Change Requests
          </h1>
          <p className="font-sans text-body-md text-on-surface-variant">
            Propose updates to your assigned facility profile for admin approval.
          </p>
        </div>
        <Link
          href="/dashboard/operator/change-requests/new"
          className="inline-flex items-center gap-1.5 rounded-full bg-deep-teal px-5 py-2.5 font-sans text-label-lg text-on-primary transition-colors hover:bg-primary"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          New Change Request
        </Link>
      </div>

      <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-1 overflow-x-auto" role="tablist" aria-label="Filter by status">
          {FILTERS.map((item) => {
            const active = status === item.key;
            return (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setStatus(item.key)}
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
        <label className="flex flex-col gap-1 lg:w-64">
          <span className="sr-only">Filter by facility</span>
          <select
            value={facilityId}
            onChange={(event) => setFacilityId(event.target.value)}
            className="rounded-full border border-outline bg-background px-4 py-1.5 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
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
          title="No assigned facilities"
          description="Change requests appear once you have an active facility assignment."
        />
      ) : requestsQueries.isError ? (
        <ErrorState
          message={getApiErrorMessage(requestsQueries.error)}
          onRetry={() => void requestsQueries.refetch()}
        />
      ) : visibleRequests.length === 0 ? (
        <EmptyState
          title="No change requests"
          description="Submit a new request to propose updates to a facility profile."
        />
      ) : (
        <>
          {/* Desktop table */}
          <section className="hidden overflow-hidden rounded-xl border border-outline bg-surface lg:block">
            <table className="w-full border-collapse text-left">
              <thead className="border-b border-outline bg-background">
                <tr>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Request</th>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Facility</th>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Changes</th>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Submitted</th>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Status</th>
                  <th className="px-5 py-3 text-right font-sans text-label-md text-on-surface-variant">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline">
                {visibleRequests.map((request) => (
                  <tr key={request.id}>
                    <td className="px-5 py-4 font-sans text-label-md tabular-nums text-primary">
                      #{request.id.slice(-6).toUpperCase()}
                    </td>
                    <td className="px-5 py-4 font-sans text-body-sm text-on-surface">
                      {request.facilityName}
                    </td>
                    <td className="px-5 py-4 font-sans text-body-sm text-on-surface-variant">
                      {summarizeChanges(request)}
                    </td>
                    <td className="px-5 py-4 font-sans text-body-sm tabular-nums text-on-surface">
                      {formatDhakaDateTime(request.createdAt)}
                    </td>
                    <td className="px-5 py-4">
                      <PatientStatusPill
                        label={requestStatusLabel(request.status)}
                        tone={requestTone(request.status)}
                      />
                    </td>
                    <td className="px-5 py-4 text-right">
                      <Link
                        href={`/dashboard/operator/change-requests/${request.id}?facilityId=${request.facilityId}`}
                        className="inline-flex whitespace-nowrap rounded-full bg-deep-teal px-4 py-1.5 font-sans text-label-md text-on-primary transition-colors hover:bg-primary"
                      >
                        View Details
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          {/* Mobile cards */}
          <div className="flex flex-col gap-3 lg:hidden">
            {visibleRequests.map((request) => (
              <article
                key={request.id}
                className="flex flex-col gap-2 rounded-xl border border-outline bg-surface p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-sans text-label-md tabular-nums text-primary">
                    #{request.id.slice(-6).toUpperCase()}
                  </span>
                  <PatientStatusPill
                    label={requestStatusLabel(request.status)}
                    tone={requestTone(request.status)}
                  />
                </div>
                <span className="font-sans text-body-sm text-on-surface">{request.facilityName}</span>
                <span className="font-sans text-body-sm text-on-surface-variant">
                  {summarizeChanges(request)}
                </span>
                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="font-sans text-label-md tabular-nums text-on-surface-variant">
                    {formatDhakaDateTime(request.createdAt)}
                  </span>
                  <Link
                    href={`/dashboard/operator/change-requests/${request.id}?facilityId=${request.facilityId}`}
                    className="rounded-full bg-deep-teal px-4 py-1.5 font-sans text-label-md text-on-primary"
                  >
                    Details
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
