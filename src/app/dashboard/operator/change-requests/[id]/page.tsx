"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Clock } from "lucide-react";

import { PatientStatusPill } from "@/components/patient/patient-ui";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { operatorFacilitiesApi } from "@/lib/api/facilities";
import type { FacilityChangeRequest } from "@/lib/api/types";
import { useAuth } from "@/lib/auth/session";
import { formatDhakaDateTime } from "@/lib/booking";

function requestTone(status: string): "success" | "neutral" | "danger" | "muted" {
  if (status === "approved") return "success";
  if (status === "rejected") return "danger";
  if (status === "pending") return "neutral";
  return "muted";
}

function requestStatusLabel(status: string): string {
  if (status === "approved") return "Approved";
  if (status === "rejected") return "Rejected";
  if (status === "pending") return "Pending Admin Review";
  return status;
}

function formatFieldLabel(key: string): string {
  return key.charAt(0).toUpperCase() + key.slice(1);
}

export default function OperatorChangeRequestDetailsPage() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const requestId = params.id;
  const facilityIdParam = searchParams.get("facilityId") ?? "";
  const { user } = useAuth();

  const facilitiesQuery = useQuery({
    queryKey: ["operator-facilities"],
    queryFn: () => operatorFacilitiesApi.list(),
    enabled: user?.role === "operator",
  });

  const facilities = useMemo(() => facilitiesQuery.data?.data ?? [], [facilitiesQuery.data]);

  // Single-request detail endpoint নেই — assigned facility-র list থেকে resolve করি।
  const requestsQuery = useQuery({
    queryKey: ["operator-change-request-detail", requestId, facilities.map((f) => f.id).join(",")],
    queryFn: async () => {
      const ordered = facilityIdParam
        ? [
            ...facilities.filter((facility) => facility.id === facilityIdParam),
            ...facilities.filter((facility) => facility.id !== facilityIdParam),
          ]
        : facilities;
      for (const facility of ordered) {
        const response = await operatorFacilitiesApi.changeRequests(facility.id, { limit: 50 });
        const match = response.data.find((item) => item.id === requestId);
        if (match) return { request: match, facilityName: facility.name };
      }
      return null;
    },
    enabled: facilities.length > 0 && Boolean(requestId),
    retry: false,
  });

  if (user && user.role !== "operator") {
    return <ErrorState message="This page is available to facility operators only." />;
  }

  if (facilitiesQuery.isLoading || requestsQuery.isLoading) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-28 w-full rounded-xl" />
        <Skeleton className="h-48 w-full rounded-xl" />
      </div>
    );
  }

  if (facilitiesQuery.isError) {
    return (
      <ErrorState
        message={getApiErrorMessage(facilitiesQuery.error)}
        onRetry={() => void facilitiesQuery.refetch()}
      />
    );
  }

  if (facilities.length === 0) {
    return (
      <EmptyState
        title="No assigned facilities"
        description="Change request details require an active facility assignment."
      />
    );
  }

  if (requestsQuery.isError) {
    return (
      <ErrorState
        message={getApiErrorMessage(requestsQuery.error)}
        onRetry={() => void requestsQuery.refetch()}
      />
    );
  }

  const resolved = requestsQuery.data;
  if (!resolved) {
    return (
      <div className="flex flex-col gap-4">
        <Link
          href="/dashboard/operator/change-requests"
          className="inline-flex w-fit items-center gap-1.5 font-sans text-label-md text-deep-teal hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Change Requests
        </Link>
        <EmptyState
          title="Change request not found"
          description="This request does not belong to any of your assigned facilities."
        />
      </div>
    );
  }

  const request: FacilityChangeRequest = resolved.request;
  const proposedKeys = Object.keys(request.proposedChanges ?? {});
  const reference = `#${request.id.slice(-6).toUpperCase()}`;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <Link
            href="/dashboard/operator/change-requests"
            className="inline-flex items-center gap-1.5 font-sans text-label-md text-deep-teal hover:text-primary"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Change Requests
          </Link>
          <span className="font-sans text-label-md uppercase tracking-wider tabular-nums text-primary">
            {reference}
          </span>
          <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
            Change Request Details
          </h1>
        </div>
        <PatientStatusPill
          label={requestStatusLabel(request.status)}
          tone={requestTone(request.status)}
        />
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-8">
          <section className="flex flex-col gap-4 rounded-xl border border-outline bg-surface p-5 lg:p-6">
            <h2 className="font-display text-title-lg text-on-surface">Proposed Changes</h2>
            {proposedKeys.length === 0 ? (
              <p className="font-sans text-body-sm text-on-surface-variant">
                No field changes recorded.
              </p>
            ) : (
              <div className="flex flex-col gap-3">
                {proposedKeys.map((key) => {
                  const proposed = request.proposedChanges[key];
                  const original = request.originalValues?.[key];
                  return (
                    <div
                      key={key}
                      className="flex flex-col gap-2 rounded-lg border border-outline bg-background p-4"
                    >
                      <span className="font-sans text-label-md text-on-surface-variant">
                        {formatFieldLabel(key)}
                      </span>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <div className="flex flex-col gap-0.5">
                          <span className="font-sans text-label-sm text-on-surface-variant">
                            Current approved value
                          </span>
                          <span className="font-sans text-body-sm text-on-surface">
                            {original ?? "—"}
                          </span>
                        </div>
                        <div className="flex flex-col gap-0.5">
                          <span className="font-sans text-label-sm text-on-surface-variant">
                            Proposed new value
                          </span>
                          <span className="font-sans text-body-sm font-semibold text-deep-teal">
                            {proposed ?? "—"}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-5 lg:p-6">
            <h2 className="font-display text-title-lg text-on-surface">Request History</h2>
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-background px-4 py-3">
                <span className="flex items-center gap-1.5 font-sans text-label-lg text-on-surface">
                  <Clock className="h-4 w-4 text-deep-teal" aria-hidden="true" />
                  Submitted for admin review
                </span>
                <span className="font-sans text-body-sm tabular-nums text-on-surface-variant">
                  {formatDhakaDateTime(request.createdAt)}
                </span>
              </div>
              {request.reviewedAt ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-background px-4 py-3">
                  <span className="font-sans text-label-lg text-on-surface">
                    {request.status === "approved" ? "Approved by admin" : "Reviewed by admin"}
                  </span>
                  <span className="font-sans text-body-sm tabular-nums text-on-surface-variant">
                    {formatDhakaDateTime(request.reviewedAt)}
                  </span>
                </div>
              ) : null}
              {request.rejectionReason ? (
                <div className="flex flex-col gap-1 rounded-lg border border-error/40 bg-background px-4 py-3">
                  <span className="font-sans text-label-md text-error">Rejection reason</span>
                  <span className="font-sans text-body-sm text-on-surface">
                    {request.rejectionReason}
                  </span>
                </div>
              ) : null}
            </div>
          </section>
        </div>

        <aside className="flex min-w-0 flex-col gap-6 lg:col-span-4">
          <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-5 lg:p-6">
            <h2 className="font-display text-title-lg text-on-surface">Request Summary</h2>
            <div className="flex flex-col gap-0.5 rounded-lg bg-background p-4">
              <span className="font-sans text-body-sm text-on-surface-variant">Facility</span>
              <span className="font-display text-title-md text-on-surface">
                {resolved.facilityName}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-background p-4">
              <span className="font-sans text-body-sm text-on-surface-variant">Reference</span>
              <span className="font-sans text-label-lg tabular-nums text-on-surface">
                {reference}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-background p-4">
              <span className="font-sans text-body-sm text-on-surface-variant">Status</span>
              <PatientStatusPill
                label={requestStatusLabel(request.status)}
                tone={requestTone(request.status)}
              />
            </div>
            <div className="flex items-center justify-between rounded-lg bg-background p-4">
              <span className="font-sans text-body-sm text-on-surface-variant">Fields changed</span>
              <span className="font-sans text-label-lg tabular-nums text-on-surface">
                {proposedKeys.length}
              </span>
            </div>
            <p className="font-sans text-body-sm text-on-surface-variant">
              Only platform administrators can approve or reject change requests. Operators cannot
              modify a submitted request.
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}
