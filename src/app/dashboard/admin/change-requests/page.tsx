"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";

import { PatientStatusPill } from "@/components/patient/patient-ui";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { FormField } from "@/components/ui/form-field";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { adminFacilitiesApi } from "@/lib/api/facilities";
import type { FacilityChangeRequest } from "@/lib/api/types";
import { useAuth } from "@/lib/auth/session";
import { buildChangeDiffRows } from "@/lib/admin";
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
  if (status === "pending") return "Pending";
  return status;
}

interface FacilityRequest extends FacilityChangeRequest {
  facilityName: string;
}

export default function AdminChangeRequestsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [facilityFilter, setFacilityFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [reviewTarget, setReviewTarget] = useState<{
    request: FacilityRequest;
    action: "approve" | "reject";
  } | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [reasonError, setReasonError] = useState<string | null>(null);

  const facilitiesQuery = useQuery({
    queryKey: ["admin-facilities-for-requests"],
    queryFn: () => adminFacilitiesApi.list({ limit: 50 }),
    enabled: user?.role === "admin",
  });

  const facilities = useMemo(
    () => facilitiesQuery.data?.data ?? [],
    [facilitiesQuery.data],
  );

  // প্রতিটি facility-র change request আলাদা query-তে আনি, তারপর merge করি।
  const requestsQuery = useQuery({
    queryKey: ["admin-change-requests", facilities.map((f) => f.id).join(",")],
    queryFn: async () => {
      const results = await Promise.all(
        facilities.map(async (facility) => {
          const response = await adminFacilitiesApi.changeRequests(facility.id, { limit: 50 });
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

  const reviewMutation = useMutation({
    mutationFn: (target: { request: FacilityRequest; action: "approve" | "reject" }) =>
      adminFacilitiesApi.reviewChangeRequest(target.request.facilityId, target.request.id, {
        action: target.action,
        ...(target.action === "reject" ? { rejectionReason: rejectionReason.trim() } : {}),
      }),
    onSuccess: (_data, variables) => {
      toast.success(
        variables.action === "approve" ? "Change request approved." : "Change request rejected.",
      );
      setReviewTarget(null);
      setRejectionReason("");
      setReasonError(null);
      void queryClient.invalidateQueries({ queryKey: ["admin-change-requests"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-facilities"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-facility"] });
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error));
    },
  });

  if (user && user.role !== "admin") {
    return <ErrorState message="This page is available to administrators only." />;
  }

  const allRequests = requestsQuery.data ?? [];
  const visibleRequests = allRequests
    .filter((request) => (facilityFilter === "all" ? true : request.facilityId === facilityFilter))
    .filter((request) => (statusFilter === "all" ? true : request.status === statusFilter))
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));

  const pendingCount = allRequests.filter((request) => request.status === "pending").length;
  const isLoading =
    facilitiesQuery.isLoading || (facilities.length > 0 && requestsQuery.isLoading);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
          Facility Change Requests
        </h1>
        <p className="font-sans text-body-md text-on-surface-variant">
          {isLoading
            ? "Loading change requests…"
            : requestsQuery.isError
              ? "Change requests unavailable"
              : `${pendingCount} pending review • Explicit admin approval required before live publish`}
        </p>
      </div>

      <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-1 overflow-x-auto" role="tablist" aria-label="Filter by request status">
          {FILTERS.map((item) => {
            const active = statusFilter === item.key;
            return (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setStatusFilter(item.key)}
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
        <label className="flex flex-col gap-1 lg:w-72">
          <span className="sr-only">Filter by facility</span>
          <select
            value={facilityFilter}
            onChange={(event) => setFacilityFilter(event.target.value)}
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
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-24 w-full rounded-xl" />
        </div>
      ) : facilitiesQuery.isError ? (
        <ErrorState
          message={getApiErrorMessage(facilitiesQuery.error)}
          onRetry={() => void facilitiesQuery.refetch()}
        />
      ) : facilities.length === 0 ? (
        <EmptyState
          title="No facilities"
          description="Change requests appear once facilities exist."
        />
      ) : requestsQuery.isError ? (
        <ErrorState
          message={getApiErrorMessage(requestsQuery.error)}
          onRetry={() => void requestsQuery.refetch()}
        />
      ) : visibleRequests.length === 0 ? (
        <EmptyState
          title="No change requests found"
          description="Try a different facility or status filter."
        />
      ) : (
        <div className="flex flex-col gap-3">
          {visibleRequests.map((request) => {
            const rows = buildChangeDiffRows(request.proposedChanges, request.originalValues);
            return (
              <article
                key={request.id}
                className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-4 lg:p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <span className="font-sans text-label-md tabular-nums text-primary">
                      #{request.id.slice(-6).toUpperCase()}
                    </span>
                    <Link
                      href={`/dashboard/admin/facilities/${request.facilityId}`}
                      className="truncate font-display text-title-md text-on-surface hover:text-primary"
                    >
                      {request.facilityName}
                    </Link>
                    <span className="font-sans text-body-sm tabular-nums text-on-surface-variant">
                      Submitted {formatDhakaDateTime(request.createdAt)}
                    </span>
                  </div>
                  <PatientStatusPill
                    label={requestStatusLabel(request.status)}
                    tone={requestTone(request.status)}
                  />
                </div>

                <div className="flex flex-col gap-2">
                  {rows.map((row) => (
                    <div
                      key={row.key}
                      className="grid grid-cols-1 gap-1 rounded-lg bg-background p-3 sm:grid-cols-2"
                    >
                      <div className="flex flex-col gap-0.5">
                        <span className="font-sans text-label-sm text-on-surface-variant">
                          {row.label} — current
                        </span>
                        <span className="break-words font-sans text-body-sm text-on-surface">
                          {row.original}
                        </span>
                      </div>
                      <div className="flex flex-col gap-0.5">
                        <span className="font-sans text-label-sm text-on-surface-variant">
                          {row.label} — proposed
                        </span>
                        <span className="break-words font-sans text-body-sm font-semibold text-deep-teal">
                          {row.proposed}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                {request.rejectionReason ? (
                  <div className="flex flex-col gap-0.5 rounded-lg border border-error/40 bg-background px-3 py-2">
                    <span className="font-sans text-label-md text-error">Rejection reason</span>
                    <span className="font-sans text-body-sm text-on-surface">
                      {request.rejectionReason}
                    </span>
                  </div>
                ) : null}

                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/dashboard/admin/change-requests/${request.id}?facilityId=${request.facilityId}`}
                    className="rounded-full border border-outline px-4 py-1.5 font-sans text-label-md text-on-surface transition-colors hover:bg-surface-container"
                  >
                    Review Diff
                  </Link>
                  {request.status === "pending" ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setRejectionReason("");
                          setReasonError(null);
                          setReviewTarget({ request, action: "approve" });
                        }}
                        className="rounded-full bg-deep-teal px-4 py-1.5 font-sans text-label-md text-on-primary transition-colors hover:bg-primary"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRejectionReason("");
                          setReasonError(null);
                          setReviewTarget({ request, action: "reject" });
                        }}
                        className="rounded-full border border-error/40 px-4 py-1.5 font-sans text-label-md text-error transition-colors hover:bg-surface-container"
                      >
                        Reject
                      </button>
                    </>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {reviewTarget?.action === "reject" ? (
        <section className="rounded-xl border border-outline bg-surface p-4">
          <FormField
            id="change-request-rejection-reason"
            label="Rejection Reason"
            error={reasonError ?? undefined}
            hint="Required when rejecting (3–500 characters)."
            required
          >
            <textarea
              id="change-request-rejection-reason"
              rows={3}
              value={rejectionReason}
              onChange={(event) => setRejectionReason(event.target.value)}
              className="rounded-lg border border-outline bg-surface px-3 py-2 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </FormField>
        </section>
      ) : null}

      <ConfirmDialog
        open={Boolean(reviewTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setReviewTarget(null);
            setRejectionReason("");
            setReasonError(null);
          }
        }}
        title={
          reviewTarget?.action === "approve" ? "Approve change request" : "Reject change request"
        }
        description={
          reviewTarget?.action === "approve"
            ? `Proposed changes for ${reviewTarget.request.facilityName} will be applied to the live facility profile.`
            : `The operator will see the rejection reason for ${reviewTarget?.request.facilityName ?? "this facility"}.`
        }
        confirmLabel={reviewTarget?.action === "approve" ? "Approve" : "Reject"}
        destructive={reviewTarget?.action === "reject"}
        isPending={reviewMutation.isPending}
        onConfirm={() => {
          if (!reviewTarget) return;
          if (reviewTarget.action === "reject") {
            const trimmed = rejectionReason.trim();
            if (trimmed.length < 3 || trimmed.length > 500) {
              setReasonError("Rejection reason must be 3–500 characters.");
              return;
            }
          }
          reviewMutation.mutate(reviewTarget);
        }}
      />
    </div>
  );
}
