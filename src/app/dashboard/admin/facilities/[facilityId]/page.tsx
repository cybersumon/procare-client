"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import {
  ArrowLeft,
  Building2,
  Globe,
  Mail,
  MapPin,
  Phone,
  Plus,
  Stethoscope,
  UserCog,
} from "lucide-react";

import { PatientStatusPill } from "@/components/patient/patient-ui";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { FormField } from "@/components/ui/form-field";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { adminUsersApi } from "@/lib/api/admin";
import { adminFacilitiesApi } from "@/lib/api/facilities";
import { useAuth } from "@/lib/auth/session";
import { buildChangeDiffRows, facilityTypeLabel } from "@/lib/admin";
import { formatDhakaDateTime } from "@/lib/booking";
import { isOptimizableImage } from "@/lib/media";

type MembershipKind = "operators" | "doctors";

export default function AdminFacilityDetailPage() {
  const params = useParams<{ facilityId: string }>();
  const facilityId = params.facilityId;
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [operatorUserId, setOperatorUserId] = useState("");
  const [doctorUserId, setDoctorUserId] = useState("");
  const [revokeTarget, setRevokeTarget] = useState<{
    kind: MembershipKind;
    membershipId: string;
  } | null>(null);
  const [reviewTarget, setReviewTarget] = useState<{
    requestId: string;
    action: "approve" | "reject";
  } | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [statusConfirmOpen, setStatusConfirmOpen] = useState(false);

  const enabled = Boolean(facilityId) && user?.role === "admin";

  const facilityQuery = useQuery({
    queryKey: ["admin-facility", facilityId],
    queryFn: () =>
      adminFacilitiesApi
        .list({ limit: 50 })
        .then((res) => res.data.find((f) => f.id === facilityId) ?? null),
    enabled,
  });

  const operatorsQuery = useQuery({
    queryKey: ["admin-facility-operators", facilityId],
    queryFn: () => adminFacilitiesApi.operators(facilityId, { limit: 50 }),
    enabled,
  });

  const doctorsQuery = useQuery({
    queryKey: ["admin-facility-doctors", facilityId],
    queryFn: () => adminFacilitiesApi.doctors(facilityId, { limit: 50 }),
    enabled,
  });

  const requestsQuery = useQuery({
    queryKey: ["admin-facility-requests", facilityId],
    queryFn: () => adminFacilitiesApi.changeRequests(facilityId, { limit: 50 }),
    enabled,
  });

  // Membership userId → নাম/ইমেইল দেখানোর জন্য operator ও doctor account list।
  const operatorAccountsQuery = useQuery({
    queryKey: ["admin-operator-accounts"],
    queryFn: () => adminUsersApi.list({ role: "operator", limit: 50 }),
    enabled,
    retry: false,
  });

  const doctorAccountsQuery = useQuery({
    queryKey: ["admin-doctor-accounts"],
    queryFn: () => adminUsersApi.list({ role: "doctor", limit: 50 }),
    enabled,
    retry: false,
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["admin-facility-operators", facilityId] });
    void queryClient.invalidateQueries({ queryKey: ["admin-facility-doctors", facilityId] });
    void queryClient.invalidateQueries({ queryKey: ["admin-facility-requests", facilityId] });
    void queryClient.invalidateQueries({ queryKey: ["admin-facility", facilityId] });
  };

  const assignMutation = useMutation({
    mutationFn: ({ kind, userId }: { kind: MembershipKind; userId: string }) =>
      kind === "operators"
        ? adminFacilitiesApi.assignOperator(facilityId, userId)
        : adminFacilitiesApi.assignDoctor(facilityId, userId),
    onSuccess: (_data, variables) => {
      toast.success(variables.kind === "operators" ? "Operator assigned." : "Doctor affiliated.");
      if (variables.kind === "operators") setOperatorUserId("");
      else setDoctorUserId("");
      invalidate();
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  });

  const revokeMutation = useMutation({
    mutationFn: (target: { kind: MembershipKind; membershipId: string }) =>
      target.kind === "operators"
        ? adminFacilitiesApi.revokeOperator(facilityId, target.membershipId)
        : adminFacilitiesApi.revokeDoctor(facilityId, target.membershipId),
    onSuccess: () => {
      toast.success("Membership revoked.");
      setRevokeTarget(null);
      invalidate();
    },
    onError: (error) => {
      setRevokeTarget(null);
      toast.error(getApiErrorMessage(error));
    },
  });

  const reviewMutation = useMutation({
    mutationFn: (target: { requestId: string; action: "approve" | "reject" }) =>
      adminFacilitiesApi.reviewChangeRequest(facilityId, target.requestId, {
        action: target.action,
        ...(target.action === "reject" ? { rejectionReason: rejectionReason.trim() } : {}),
      }),
    onSuccess: () => {
      toast.success("Change request reviewed.");
      setReviewTarget(null);
      setRejectionReason("");
      invalidate();
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error));
    },
  });

  const statusMutation = useMutation({
    mutationFn: (next: "active" | "suspended") =>
      adminFacilitiesApi.setStatus(facilityId, next),
    onSuccess: () => {
      toast.success("Facility status updated.");
      setStatusConfirmOpen(false);
      invalidate();
      void queryClient.invalidateQueries({ queryKey: ["admin-facilities"] });
    },
    onError: (error) => {
      setStatusConfirmOpen(false);
      toast.error(getApiErrorMessage(error));
    },
  });

  const operatorNames = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of operatorAccountsQuery.data?.data ?? []) map.set(item.id, item.name);
    return map;
  }, [operatorAccountsQuery.data]);

  const doctorNames = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of doctorAccountsQuery.data?.data ?? []) map.set(item.id, item.name);
    return map;
  }, [doctorAccountsQuery.data]);

  if (user && user.role !== "admin") {
    return <ErrorState message="This page is available to administrators only." />;
  }

  if (facilityQuery.isLoading) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-40 w-full rounded-xl" />
        <Skeleton className="h-48 w-full rounded-xl" />
      </div>
    );
  }

  const facility = facilityQuery.data;

  if (facilityQuery.isError || !facility) {
    return (
      <div className="flex flex-col gap-4">
        <Link
          href="/dashboard/admin/facilities"
          className="inline-flex w-fit items-center gap-1.5 font-sans text-label-md text-deep-teal hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Facilities
        </Link>
        <ErrorState
          message={getApiErrorMessage(facilityQuery.error)}
          onRetry={() => void facilityQuery.refetch()}
        />
      </div>
    );
  }

  const operators = operatorsQuery.data?.data ?? [];
  const doctors = doctorsQuery.data?.data ?? [];
  const requests = requestsQuery.data?.data ?? [];
  const pendingRequests = requests.filter((item) => item.status === "pending");
  const activeOperators = operators.filter((item) => item.status === "active");
  const activeDoctors = doctors.filter((item) => item.status === "active");
  const nextStatus = facility.status === "active" ? "suspended" : "active";

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <Link
          href="/dashboard/admin/facilities"
          className="inline-flex w-fit items-center gap-1.5 font-sans text-label-md text-deep-teal hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Facilities
        </Link>
      </div>

      {/* Facility header */}
      <section className="flex flex-col gap-4 rounded-xl border border-outline bg-surface p-5 lg:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-4">
            <span className="relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-outline bg-surface-container">
              {isOptimizableImage(facility.imageUrl ?? facility.logoUrl) ? (
                <Image
                  src={(facility.imageUrl ?? facility.logoUrl) as string}
                  alt={facility.name}
                  fill
                  sizes="80px"
                  className="object-cover"
                />
              ) : (
                <Building2 className="h-8 w-8 text-deep-teal" aria-hidden="true" />
              )}
            </span>
            <div className="flex min-w-0 flex-col gap-1">
              <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
                {facility.name}
              </h1>
              <div className="flex flex-wrap items-center gap-2">
                <PatientStatusPill
                  label={facility.status === "active" ? "Active" : "Suspended"}
                  tone={facility.status === "active" ? "success" : "danger"}
                />
                <PatientStatusPill label={facilityTypeLabel(facility.type)} tone="muted" />
              </div>
              <span className="font-sans text-body-sm text-on-surface-variant">
                {activeDoctors.length} affiliated doctor{activeDoctors.length === 1 ? "" : "s"} •{" "}
                {activeOperators.length} assigned operator{activeOperators.length === 1 ? "" : "s"}
              </span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/dashboard/admin/facilities/${facilityId}/edit`}
              className="rounded-full bg-deep-teal px-4 py-2 font-sans text-label-md text-on-primary transition-colors hover:bg-primary"
            >
              Edit Facility
            </Link>
            <button
              type="button"
              onClick={() => setStatusConfirmOpen(true)}
              className={`rounded-full border px-4 py-2 font-sans text-label-md transition-colors ${
                nextStatus === "suspended"
                  ? "border-error/40 text-error hover:bg-surface-container"
                  : "border-outline text-on-surface hover:bg-surface-container"
              }`}
            >
              {nextStatus === "suspended" ? "Suspend Listing" : "Activate Listing"}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex items-start gap-2 rounded-lg bg-background p-3">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-deep-teal" aria-hidden="true" />
            <div className="flex min-w-0 flex-col">
              <span className="font-sans text-body-sm text-on-surface-variant">Address</span>
              <span className="font-sans text-body-sm text-on-surface">
                {facility.address}, {facility.city}
              </span>
            </div>
          </div>
          <div className="flex items-start gap-2 rounded-lg bg-background p-3">
            <Phone className="mt-0.5 h-4 w-4 shrink-0 text-deep-teal" aria-hidden="true" />
            <div className="flex min-w-0 flex-col">
              <span className="font-sans text-body-sm text-on-surface-variant">Phone</span>
              <span className="break-all font-sans text-body-sm text-on-surface">
                {facility.phone ?? "Not provided"}
              </span>
            </div>
          </div>
          <div className="flex items-start gap-2 rounded-lg bg-background p-3">
            <Mail className="mt-0.5 h-4 w-4 shrink-0 text-deep-teal" aria-hidden="true" />
            <div className="flex min-w-0 flex-col">
              <span className="font-sans text-body-sm text-on-surface-variant">Email</span>
              <span className="break-all font-sans text-body-sm text-on-surface">
                {facility.email ?? "Not provided"}
              </span>
            </div>
          </div>
          <div className="flex items-start gap-2 rounded-lg bg-background p-3">
            <Globe className="mt-0.5 h-4 w-4 shrink-0 text-deep-teal" aria-hidden="true" />
            <div className="flex min-w-0 flex-col">
              <span className="font-sans text-body-sm text-on-surface-variant">Website</span>
              <span className="break-all font-sans text-body-sm text-on-surface">
                {facility.website ?? "Not provided"}
              </span>
            </div>
          </div>
        </div>

        {facility.description ? (
          <p className="font-sans text-body-md text-on-surface-variant">{facility.description}</p>
        ) : null}
      </section>

      {/* Pending change requests */}
      <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-title-lg text-on-surface">Pending Change Requests</h2>
          <span className="font-sans text-body-sm text-on-surface-variant">
            {pendingRequests.length} pending
          </span>
        </div>
        {requestsQuery.isLoading ? (
          <Skeleton className="h-24 w-full rounded-lg" />
        ) : requestsQuery.isError ? (
          <ErrorState
            message={getApiErrorMessage(requestsQuery.error)}
            onRetry={() => void requestsQuery.refetch()}
          />
        ) : pendingRequests.length === 0 ? (
          <EmptyState
            title="No pending change requests"
            description="Operator-submitted facility changes awaiting review will appear here."
          />
        ) : (
          <div className="flex flex-col gap-3">
            {pendingRequests.map((request) => {
              const rows = buildChangeDiffRows(request.proposedChanges, request.originalValues);
              return (
                <div
                  key={request.id}
                  className="flex flex-col gap-3 rounded-lg border border-outline bg-background p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-sans text-label-md tabular-nums text-primary">
                      #{request.id.slice(-6).toUpperCase()}
                    </span>
                    <span className="font-sans text-body-sm tabular-nums text-on-surface-variant">
                      Submitted {formatDhakaDateTime(request.createdAt)}
                    </span>
                  </div>
                  <div className="flex flex-col gap-2">
                    {rows.map((row) => (
                      <div
                        key={row.key}
                        className="grid grid-cols-1 gap-1 rounded-lg bg-surface p-3 sm:grid-cols-2"
                      >
                        <div className="flex flex-col gap-0.5">
                          <span className="font-sans text-label-sm text-on-surface-variant">
                            {row.label} — current
                          </span>
                          <span className="wrap-break-word font-sans text-body-sm text-on-surface">
                            {row.original}
                          </span>
                        </div>
                        <div className="flex flex-col gap-0.5">
                          <span className="font-sans text-label-sm text-on-surface-variant">
                            {row.label} — proposed
                          </span>
                          <span className="wrap-break-word font-sans text-body-sm font-semibold text-deep-teal">
                            {row.proposed}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setRejectionReason("");
                        setReviewTarget({ requestId: request.id, action: "approve" });
                      }}
                      className="rounded-full bg-deep-teal px-4 py-1.5 font-sans text-label-md text-on-primary transition-colors hover:bg-primary"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRejectionReason("");
                        setReviewTarget({ requestId: request.id, action: "reject" });
                      }}
                      className="rounded-full border border-error/40 px-4 py-1.5 font-sans text-label-md text-error transition-colors hover:bg-surface-container"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        {/* Operators */}
        <section className="flex min-w-0 flex-col gap-4 rounded-xl border border-outline bg-surface p-5">
          <div className="flex items-center gap-2">
            <UserCog className="h-4 w-4 text-deep-teal" aria-hidden="true" />
            <h2 className="font-display text-title-lg text-on-surface">Assigned Operators</h2>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <FormField id="assign-operator" label="Operator user ID" className="min-w-0 flex-1">
              <input
                id="assign-operator"
                value={operatorUserId}
                onChange={(event) => setOperatorUserId(event.target.value)}
                placeholder="24-character user ID"
                className="w-full rounded-lg border border-outline bg-surface px-3 py-2 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </FormField>
            <button
              type="button"
              disabled={operatorUserId.trim().length !== 24 || assignMutation.isPending}
              onClick={() =>
                assignMutation.mutate({ kind: "operators", userId: operatorUserId.trim() })
              }
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full bg-deep-teal px-4 py-2 font-sans text-label-md text-on-primary transition-colors hover:bg-primary disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Assign
            </button>
          </div>
          {operatorsQuery.isLoading ? (
            <Skeleton className="h-20 w-full rounded-lg" />
          ) : operatorsQuery.isError ? (
            <ErrorState
              message={getApiErrorMessage(operatorsQuery.error)}
              onRetry={() => void operatorsQuery.refetch()}
            />
          ) : operators.length === 0 ? (
            <EmptyState
              title="No operators assigned"
              description="Assign an active operator account by user ID."
            />
          ) : (
            <div className="flex flex-col gap-2">
              {operators.map((membership) => (
                <div
                  key={membership.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-background px-4 py-3"
                >
                  <div className="flex min-w-0 flex-col">
                    <span className="truncate font-sans text-label-lg text-on-surface">
                      {operatorNames.get(membership.userId) ?? membership.userId}
                    </span>
                    <span className="font-sans text-body-sm text-on-surface-variant">
                      Assigned {formatDhakaDateTime(membership.createdAt)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <PatientStatusPill
                      label={membership.status === "active" ? "Active" : membership.status}
                      tone={membership.status === "active" ? "success" : "muted"}
                    />
                    <button
                      type="button"
                      disabled={membership.status !== "active"}
                      onClick={() =>
                        setRevokeTarget({ kind: "operators", membershipId: membership.id })
                      }
                      className="rounded-full border border-error/40 px-3 py-1.5 font-sans text-label-md text-error transition-colors hover:bg-surface-container disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Revoke
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Doctors */}
        <section className="flex min-w-0 flex-col gap-4 rounded-xl border border-outline bg-surface p-5">
          <div className="flex items-center gap-2">
            <Stethoscope className="h-4 w-4 text-deep-teal" aria-hidden="true" />
            <h2 className="font-display text-title-lg text-on-surface">Affiliated Doctors</h2>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <FormField id="assign-doctor" label="Doctor user ID" className="min-w-0 flex-1">
              <input
                id="assign-doctor"
                value={doctorUserId}
                onChange={(event) => setDoctorUserId(event.target.value)}
                placeholder="24-character user ID"
                className="w-full rounded-lg border border-outline bg-surface px-3 py-2 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </FormField>
            <button
              type="button"
              disabled={doctorUserId.trim().length !== 24 || assignMutation.isPending}
              onClick={() =>
                assignMutation.mutate({ kind: "doctors", userId: doctorUserId.trim() })
              }
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full bg-deep-teal px-4 py-2 font-sans text-label-md text-on-primary transition-colors hover:bg-primary disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Affiliate
            </button>
          </div>
          {doctorsQuery.isLoading ? (
            <Skeleton className="h-20 w-full rounded-lg" />
          ) : doctorsQuery.isError ? (
            <ErrorState
              message={getApiErrorMessage(doctorsQuery.error)}
              onRetry={() => void doctorsQuery.refetch()}
            />
          ) : doctors.length === 0 ? (
            <EmptyState
              title="No doctors affiliated"
              description="Affiliate an approved verified doctor account by user ID."
            />
          ) : (
            <div className="flex flex-col gap-2">
              {doctors.map((membership) => (
                <div
                  key={membership.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-background px-4 py-3"
                >
                  <div className="flex min-w-0 flex-col">
                    <span className="truncate font-sans text-label-lg text-on-surface">
                      {doctorNames.get(membership.userId) ?? membership.userId}
                    </span>
                    <span className="font-sans text-body-sm text-on-surface-variant">
                      Affiliated {formatDhakaDateTime(membership.createdAt)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <PatientStatusPill
                      label={membership.status === "active" ? "Active" : membership.status}
                      tone={membership.status === "active" ? "success" : "muted"}
                    />
                    <button
                      type="button"
                      disabled={membership.status !== "active"}
                      onClick={() =>
                        setRevokeTarget({ kind: "doctors", membershipId: membership.id })
                      }
                      className="rounded-full border border-error/40 px-3 py-1.5 font-sans text-label-md text-error transition-colors hover:bg-surface-container disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Revoke
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Rejection reason input */}
      {reviewTarget?.action === "reject" ? (
        <section className="rounded-xl border border-outline bg-surface p-4">
          <FormField
            id="facility-rejection-reason"
            label="Rejection Reason"
            hint="Required when rejecting (3–500 characters)."
            required
          >
            <textarea
              id="facility-rejection-reason"
              rows={3}
              value={rejectionReason}
              onChange={(event) => setRejectionReason(event.target.value)}
              className="rounded-lg border border-outline bg-surface px-3 py-2 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </FormField>
        </section>
      ) : null}

      <ConfirmDialog
        open={Boolean(revokeTarget)}
        onOpenChange={(open) => {
          if (!open) setRevokeTarget(null);
        }}
        title="Revoke membership"
        description="This membership will be revoked and the user will lose facility-scoped access."
        confirmLabel="Revoke"
        destructive
        isPending={revokeMutation.isPending}
        onConfirm={() => {
          if (revokeTarget) revokeMutation.mutate(revokeTarget);
        }}
      />

      <ConfirmDialog
        open={Boolean(reviewTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setReviewTarget(null);
            setRejectionReason("");
          }
        }}
        title={
          reviewTarget?.action === "approve" ? "Approve change request" : "Reject change request"
        }
        description={
          reviewTarget?.action === "approve"
            ? "Approved changes will be applied to the facility profile."
            : "Provide a rejection reason for the operator."
        }
        confirmLabel={reviewTarget?.action === "approve" ? "Approve" : "Reject"}
        destructive={reviewTarget?.action === "reject"}
        isPending={reviewMutation.isPending}
        onConfirm={() => {
          if (!reviewTarget) return;
          if (reviewTarget.action === "reject") {
            const trimmed = rejectionReason.trim();
            if (trimmed.length < 3 || trimmed.length > 500) {
              toast.error("Rejection reason must be 3–500 characters.");
              return;
            }
          }
          reviewMutation.mutate(reviewTarget);
        }}
      />

      <ConfirmDialog
        open={statusConfirmOpen}
        onOpenChange={setStatusConfirmOpen}
        title={nextStatus === "suspended" ? "Suspend facility" : "Activate facility"}
        description={
          nextStatus === "suspended"
            ? `${facility.name} will be suspended and hidden from public discovery.`
            : `${facility.name} will become active again.`
        }
        confirmLabel={nextStatus === "suspended" ? "Suspend" : "Activate"}
        destructive={nextStatus === "suspended"}
        isPending={statusMutation.isPending}
        onConfirm={() => statusMutation.mutate(nextStatus)}
      />
    </div>
  );
}
