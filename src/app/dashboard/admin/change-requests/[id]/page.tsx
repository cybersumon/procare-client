"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { ArrowLeft, Clock } from "lucide-react";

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

export default function AdminChangeRequestDetailsPage() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const requestId = params.id;
  const facilityIdParam = searchParams.get("facilityId") ?? "";
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [reviewTarget, setReviewTarget] = useState<"approve" | "reject" | null>(null);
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

  // Global detail endpoint নেই — authorized facility context থেকে request resolve করি।
  const requestQuery = useQuery({
    queryKey: ["admin-change-request-detail", requestId, facilities.map((f) => f.id).join(",")],
    queryFn: async () => {
      const ordered = facilityIdParam
        ? [
            ...facilities.filter((facility) => facility.id === facilityIdParam),
            ...facilities.filter((facility) => facility.id !== facilityIdParam),
          ]
        : facilities;
      for (const facility of ordered) {
        const response = await adminFacilitiesApi.changeRequests(facility.id, { limit: 50 });
        const match = response.data.find((item) => item.id === requestId);
        if (match) return { request: match, facilityName: facility.name };
      }
      return null;
    },
    enabled: facilities.length > 0 && Boolean(requestId),
    retry: false,
  });

  const reviewMutation = useMutation({
    mutationFn: (action: "approve" | "reject") => {
      const resolved = requestQuery.data;
      if (!resolved) throw new Error("Change request not found.");
      return adminFacilitiesApi.reviewChangeRequest(resolved.request.facilityId, requestId, {
        action,
        ...(action === "reject" ? { rejectionReason: rejectionReason.trim() } : {}),
      });
    },
    onSuccess: (_data, action) => {
      toast.success(
        action === "approve" ? "Change request approved." : "Change request rejected.",
      );
      setReviewTarget(null);
      setRejectionReason("");
      setReasonError(null);
      void queryClient.invalidateQueries({ queryKey: ["admin-change-request-detail"] });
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

  if (facilitiesQuery.isLoading || requestQuery.isLoading) {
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

  if (requestQuery.isError) {
    return (
      <ErrorState
        message={getApiErrorMessage(requestQuery.error)}
        onRetry={() => void requestQuery.refetch()}
      />
    );
  }

  const resolved = requestQuery.data;

  if (!resolved) {
    return (
      <div className="flex flex-col gap-4">
        <Link
          href="/dashboard/admin/change-requests"
          className="inline-flex w-fit items-center gap-1.5 font-sans text-label-md text-deep-teal hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Change Requests
        </Link>
        <EmptyState
          title="Change request not found"
          description="This request does not belong to any facility you can review."
        />
      </div>
    );
  }

  const request: FacilityChangeRequest = resolved.request;
  const rows = buildChangeDiffRows(request.proposedChanges, request.originalValues);
  const reference = `#${request.id.slice(-6).toUpperCase()}`;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <Link
            href="/dashboard/admin/change-requests"
            className="inline-flex w-fit items-center gap-1.5 font-sans text-label-md text-deep-teal hover:text-primary"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Change Requests
          </Link>
          <span className="font-sans text-label-md uppercase tracking-wider tabular-nums text-primary">
            Review {reference}
          </span>
          <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
            {resolved.facilityName} — Operator Update
          </h1>
          <p className="font-sans text-body-md text-on-surface-variant">
            Submitted {formatDhakaDateTime(request.createdAt)} • Requires explicit approval before
            public directory updates.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <PatientStatusPill
            label={requestStatusLabel(request.status)}
            tone={requestTone(request.status)}
          />
          {request.status === "pending" ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setRejectionReason("");
                  setReasonError(null);
                  setReviewTarget("approve");
                }}
                className="rounded-full bg-deep-teal px-5 py-2.5 font-sans text-label-lg text-on-primary transition-colors hover:bg-primary"
              >
                Approve &amp; Publish
              </button>
              <button
                type="button"
                onClick={() => {
                  setRejectionReason("");
                  setReasonError(null);
                  setReviewTarget("reject");
                }}
                className="rounded-full border border-error/40 px-5 py-2.5 font-sans text-label-lg text-error transition-colors hover:bg-surface-container"
              >
                Reject
              </button>
            </>
          ) : null}
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-8">
          <section className="flex flex-col gap-4 rounded-xl border border-outline bg-surface p-5 lg:p-6">
            <h2 className="font-display text-title-lg text-on-surface">
              Current Live Values (Before)
            </h2>
            {rows.length === 0 ? (
              <p className="font-sans text-body-sm text-on-surface-variant">
                No field changes recorded.
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                {rows.map((row) => (
                  <div
                    key={row.key}
                    className="flex flex-col gap-0.5 rounded-lg bg-background px-4 py-3"
                  >
                    <span className="font-sans text-label-md text-on-surface-variant">
                      {row.label}
                    </span>
                    <span className="wrap-break-word font-sans text-body-sm text-on-surface">
                      {row.original}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="flex flex-col gap-4 rounded-xl border border-outline bg-surface p-5 lg:p-6">
            <h2 className="font-display text-title-lg text-on-surface">
              Proposed Values (After)
            </h2>
            <div className="flex flex-col gap-2">
              {rows.map((row) => (
                <div
                  key={row.key}
                  className="flex flex-col gap-0.5 rounded-lg border border-mint-accent bg-soft-mint px-4 py-3"
                >
                  <span className="font-sans text-label-md text-deep-teal">{row.label}</span>
                  <span className="wrap-break-word font-sans text-body-sm font-semibold text-deep-teal">
                    {row.proposed}
                  </span>
                </div>
              ))}
            </div>
          </section>

          {request.status === "pending" ? (
            <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-5 lg:p-6">
              <h2 className="font-display text-title-lg text-on-surface">
                Admin Review Note (Required for Rejection)
              </h2>
              <FormField
                id="admin-review-note"
                label="Review note"
                error={reasonError ?? undefined}
                hint="3–500 characters. Sent to the operator when rejecting."
              >
                <textarea
                  id="admin-review-note"
                  rows={3}
                  value={rejectionReason}
                  onChange={(event) => setRejectionReason(event.target.value)}
                  className="rounded-lg border border-outline bg-surface px-3 py-2 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </FormField>
            </section>
          ) : null}
        </div>

        <aside className="flex min-w-0 flex-col gap-6 lg:col-span-4">
          <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-5 lg:p-6">
            <h2 className="font-display text-title-lg text-on-surface">Request Summary</h2>
            <div className="flex flex-col gap-0.5 rounded-lg bg-background p-4">
              <span className="font-sans text-body-sm text-on-surface-variant">Facility</span>
              <Link
                href={`/dashboard/admin/facilities/${request.facilityId}`}
                className="font-display text-title-md text-on-surface hover:text-primary"
              >
                {resolved.facilityName}
              </Link>
            </div>
            <div className="flex items-center justify-between gap-2 rounded-lg bg-background p-4">
              <span className="font-sans text-body-sm text-on-surface-variant">Reference</span>
              <span className="font-sans text-label-lg tabular-nums text-on-surface">
                {reference}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 rounded-lg bg-background p-4">
              <span className="font-sans text-body-sm text-on-surface-variant">Status</span>
              <PatientStatusPill
                label={requestStatusLabel(request.status)}
                tone={requestTone(request.status)}
              />
            </div>
            <div className="flex items-center justify-between gap-2 rounded-lg bg-background p-4">
              <span className="font-sans text-body-sm text-on-surface-variant">Fields changed</span>
              <span className="font-sans text-label-lg tabular-nums text-on-surface">
                {rows.length}
              </span>
            </div>
          </section>

          <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-5 lg:p-6">
            <h2 className="font-display text-title-lg text-on-surface">Review History</h2>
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
                <div className="flex flex-col gap-0.5 rounded-lg border border-error/40 bg-background px-4 py-3">
                  <span className="font-sans text-label-md text-error">Rejection reason</span>
                  <span className="font-sans text-body-sm text-on-surface">
                    {request.rejectionReason}
                  </span>
                </div>
              ) : null}
            </div>
          </section>
        </aside>
      </div>

      <ConfirmDialog
        open={Boolean(reviewTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setReviewTarget(null);
            setRejectionReason("");
            setReasonError(null);
          }
        }}
        title={reviewTarget === "approve" ? "Approve change request" : "Reject change request"}
        description={
          reviewTarget === "approve"
            ? `Proposed changes for ${resolved.facilityName} will be applied to the live facility profile.`
            : `The operator will see the rejection reason for ${resolved.facilityName}.`
        }
        confirmLabel={reviewTarget === "approve" ? "Approve & Publish" : "Reject"}
        destructive={reviewTarget === "reject"}
        isPending={reviewMutation.isPending}
        onConfirm={() => {
          if (!reviewTarget) return;
          if (reviewTarget === "reject") {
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
