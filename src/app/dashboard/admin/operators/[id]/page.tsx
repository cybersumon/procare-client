"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { ArrowLeft, Building2, Plus } from "lucide-react";

import { PatientStatusPill } from "@/components/patient/patient-ui";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { FormField } from "@/components/ui/form-field";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { adminUsersApi, type AdminUser } from "@/lib/api/admin";
import { adminFacilitiesApi } from "@/lib/api/facilities";
import { useAuth } from "@/lib/auth/session";
import { canToggleAccountStatus, nextAccountStatus, resolveAccountStatus } from "@/lib/admin";
import { formatDhakaDateTime } from "@/lib/booking";

export default function AdminOperatorDetailsPage() {
  const params = useParams<{ id: string }>();
  const operatorId = params.id;
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [facilityToAssign, setFacilityToAssign] = useState("");
  const [revokeTarget, setRevokeTarget] = useState<{
    facilityId: string;
    facilityName: string;
    membershipId: string;
  } | null>(null);
  const [statusTarget, setStatusTarget] = useState<AdminUser | null>(null);

  const operatorQuery = useQuery({
    queryKey: ["admin-operator", operatorId],
    queryFn: () => adminUsersApi.get(operatorId),
    enabled: Boolean(operatorId) && user?.role === "admin",
    retry: false,
  });

  const facilitiesQuery = useQuery({
    queryKey: ["admin-facilities-for-operator"],
    queryFn: () => adminFacilitiesApi.list({ limit: 50 }),
    enabled: user?.role === "admin",
    retry: false,
  });

  const facilities = useMemo(
    () => facilitiesQuery.data?.data ?? [],
    [facilitiesQuery.data],
  );

  // সব facility-র operator membership থেকে এই operator-এর গুলো খুঁজি।
  const membershipsQuery = useQuery({
    queryKey: ["admin-operator-memberships", operatorId, facilities.map((f) => f.id).join(",")],
    queryFn: async () => {
      const results = await Promise.all(
        facilities.map(async (facility) => {
          const response = await adminFacilitiesApi.operators(facility.id, { limit: 50 });
          return response.data
            .filter((membership) => membership.userId === operatorId)
            .map((membership) => ({
              membershipId: membership.id,
              facilityId: facility.id,
              facilityName: facility.name,
              facilityCity: facility.city,
              status: membership.status,
              createdAt: membership.createdAt,
            }));
        }),
      );
      return results.flat();
    },
    enabled: Boolean(operatorId) && facilities.length > 0,
    retry: false,
  });

  const assignMutation = useMutation({
    mutationFn: (facilityId: string) =>
      adminFacilitiesApi.assignOperator(facilityId, operatorId),
    onSuccess: () => {
      toast.success("Facility assigned.");
      setFacilityToAssign("");
      void queryClient.invalidateQueries({ queryKey: ["admin-operator-memberships"] });
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  });

  const revokeMutation = useMutation({
    mutationFn: (target: { facilityId: string; membershipId: string }) =>
      adminFacilitiesApi.revokeOperator(target.facilityId, target.membershipId),
    onSuccess: () => {
      toast.success("Facility membership revoked.");
      setRevokeTarget(null);
      void queryClient.invalidateQueries({ queryKey: ["admin-operator-memberships"] });
    },
    onError: (error) => {
      setRevokeTarget(null);
      toast.error(getApiErrorMessage(error));
    },
  });

  const statusMutation = useMutation({
    mutationFn: (target: AdminUser) =>
      adminUsersApi.setStatus(target.id, nextAccountStatus(target)),
    onSuccess: () => {
      toast.success("Account status updated.");
      setStatusTarget(null);
      void queryClient.invalidateQueries({ queryKey: ["admin-operator", operatorId] });
      void queryClient.invalidateQueries({ queryKey: ["admin-operators"] });
    },
    onError: (error) => {
      setStatusTarget(null);
      toast.error(getApiErrorMessage(error));
    },
  });

  if (user && user.role !== "admin") {
    return <ErrorState message="This page is available to administrators only." />;
  }

  if (operatorQuery.isLoading) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-32 w-full rounded-xl" />
        <Skeleton className="h-48 w-full rounded-xl" />
      </div>
    );
  }

  const operator = operatorQuery.data?.data;

  if (operatorQuery.isError || !operator) {
    return (
      <div className="flex flex-col gap-4">
        <Link
          href="/dashboard/admin/operators"
          className="inline-flex w-fit items-center gap-1.5 font-sans text-label-md text-deep-teal hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Operators
        </Link>
        <ErrorState
          message={getApiErrorMessage(operatorQuery.error)}
          onRetry={() => void operatorQuery.refetch()}
        />
      </div>
    );
  }

  // Verify the selected account is actually an operator।
  if (operator.role !== "operator") {
    return (
      <div className="flex flex-col gap-4">
        <Link
          href="/dashboard/admin/operators"
          className="inline-flex w-fit items-center gap-1.5 font-sans text-label-md text-deep-teal hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Operators
        </Link>
        <EmptyState
          title="Not an operator account"
          description="This account is not a facility operator. Open the correct management section instead."
        />
      </div>
    );
  }

  const accountStatus = resolveAccountStatus(operator);
  const canToggle = canToggleAccountStatus(user?.id, operator);
  const memberships = membershipsQuery.data ?? [];
  const assignedFacilityIds = new Set(memberships.map((item) => item.facilityId));
  const assignableFacilities = facilities.filter((facility) => !assignedFacilityIds.has(facility.id));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <Link
            href="/dashboard/admin/operators"
            className="inline-flex w-fit items-center gap-1.5 font-sans text-label-md text-deep-teal hover:text-primary"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Operators
          </Link>
          <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
            {operator.name}
          </h1>
          <div className="flex flex-wrap items-center gap-2">
            <PatientStatusPill
              label={accountStatus === "active" ? "Active Operator" : "Suspended Operator"}
              tone={accountStatus === "active" ? "success" : "danger"}
            />
            <PatientStatusPill
              label={operator.emailVerified ? "Email Verified" : "Email Unverified"}
              tone={operator.emailVerified ? "success" : "muted"}
            />
          </div>
        </div>
        {canToggle ? (
          <button
            type="button"
            onClick={() => setStatusTarget(operator)}
            className={`rounded-full border px-5 py-2.5 font-sans text-label-lg transition-colors ${
              nextAccountStatus(operator) === "suspended"
                ? "border-error/40 text-error hover:bg-surface-container"
                : "border-outline text-on-surface hover:bg-surface-container"
            }`}
          >
            {nextAccountStatus(operator) === "suspended"
              ? "Suspend Operator"
              : "Reactivate Operator"}
          </button>
        ) : null}
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <section className="flex min-w-0 flex-col gap-3 rounded-xl border border-outline bg-surface p-5 lg:col-span-5">
          <h2 className="font-display text-title-lg text-on-surface">Operator Account</h2>
          <div className="flex flex-col gap-0.5 rounded-lg bg-background p-4">
            <span className="font-sans text-body-sm text-on-surface-variant">Operator Email</span>
            <span className="break-all font-sans text-label-lg text-on-surface">
              {operator.email}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 rounded-lg bg-background p-4">
            <span className="font-sans text-body-sm text-on-surface-variant">Role</span>
            <span className="font-sans text-body-sm text-on-surface">operator</span>
          </div>
          <div className="flex items-center justify-between gap-2 rounded-lg bg-background p-4">
            <span className="font-sans text-body-sm text-on-surface-variant">Registered</span>
            <span className="font-sans text-body-sm tabular-nums text-on-surface">
              {formatDhakaDateTime(operator.createdAt)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 rounded-lg bg-background p-4">
            <span className="font-sans text-body-sm text-on-surface-variant">Account Status</span>
            <PatientStatusPill
              label={accountStatus === "active" ? "Active" : "Suspended"}
              tone={accountStatus === "active" ? "success" : "danger"}
            />
          </div>
        </section>

        <section className="flex min-w-0 flex-col gap-4 rounded-xl border border-outline bg-surface p-5 lg:col-span-7">
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-deep-teal" aria-hidden="true" />
            <h2 className="font-display text-title-lg text-on-surface">Assigned Facility Scope</h2>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <FormField id="assign-facility" label="Assign facility" className="min-w-0 flex-1">
              <select
                id="assign-facility"
                value={facilityToAssign}
                onChange={(event) => setFacilityToAssign(event.target.value)}
                className="w-full rounded-lg border border-outline bg-surface px-3 py-2 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="">Select a facility…</option>
                {assignableFacilities.map((facility) => (
                  <option key={facility.id} value={facility.id}>
                    {facility.name} — {facility.city}
                  </option>
                ))}
              </select>
            </FormField>
            <button
              type="button"
              disabled={!facilityToAssign || assignMutation.isPending}
              onClick={() => assignMutation.mutate(facilityToAssign)}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full bg-deep-teal px-4 py-2 font-sans text-label-md text-on-primary transition-colors hover:bg-primary disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Assign
            </button>
          </div>

          {facilitiesQuery.isLoading || membershipsQuery.isLoading ? (
            <Skeleton className="h-24 w-full rounded-lg" />
          ) : facilitiesQuery.isError || membershipsQuery.isError ? (
            <ErrorState
              message={getApiErrorMessage(facilitiesQuery.error ?? membershipsQuery.error)}
              onRetry={() => {
                void facilitiesQuery.refetch();
                void membershipsQuery.refetch();
              }}
            />
          ) : memberships.length === 0 ? (
            <EmptyState
              title="No assigned facilities"
              description="Assign a facility to give this operator facility-scoped access."
            />
          ) : (
            <div className="flex flex-col gap-2">
              {memberships.map((membership) => (
                <div
                  key={membership.membershipId}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-background px-4 py-3"
                >
                  <div className="flex min-w-0 flex-col">
                    <Link
                      href={`/dashboard/admin/facilities/${membership.facilityId}`}
                      className="truncate font-sans text-label-lg text-on-surface hover:text-primary"
                    >
                      {membership.facilityName}
                    </Link>
                    <span className="font-sans text-body-sm text-on-surface-variant">
                      {membership.facilityCity} • Assigned{" "}
                      {formatDhakaDateTime(membership.createdAt)}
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
                        setRevokeTarget({
                          facilityId: membership.facilityId,
                          facilityName: membership.facilityName,
                          membershipId: membership.membershipId,
                        })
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

      <ConfirmDialog
        open={Boolean(revokeTarget)}
        onOpenChange={(open) => {
          if (!open) setRevokeTarget(null);
        }}
        title="Revoke facility membership"
        description={
          revokeTarget
            ? `${operator.name} will lose operator access to ${revokeTarget.facilityName}.`
            : ""
        }
        confirmLabel="Revoke"
        destructive
        isPending={revokeMutation.isPending}
        onConfirm={() => {
          if (revokeTarget) revokeMutation.mutate(revokeTarget);
        }}
      />

      <ConfirmDialog
        open={Boolean(statusTarget)}
        onOpenChange={(open) => {
          if (!open) setStatusTarget(null);
        }}
        title={
          statusTarget && nextAccountStatus(statusTarget) === "suspended"
            ? "Suspend operator account"
            : "Reactivate operator account"
        }
        description={
          statusTarget && nextAccountStatus(statusTarget) === "suspended"
            ? `${statusTarget.name} will be suspended and all active sessions will be revoked. Facility memberships are unchanged.`
            : `${statusTarget?.name ?? "Operator"} will be able to sign in again.`
        }
        confirmLabel={
          statusTarget && nextAccountStatus(statusTarget) === "suspended" ? "Suspend" : "Reactivate"
        }
        destructive={Boolean(statusTarget && nextAccountStatus(statusTarget) === "suspended")}
        isPending={statusMutation.isPending}
        onConfirm={() => {
          if (statusTarget) statusMutation.mutate(statusTarget);
        }}
      />
    </div>
  );
}
