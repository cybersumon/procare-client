"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/status-badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { adminFacilitiesApi } from "@/lib/api/facilities";
import { useAuth } from "@/lib/auth/session";

type MembershipKind = "operators" | "doctors";

export default function AdminFacilityDetailPage() {
  const params = useParams<{ facilityId: string }>();
  const facilityId = params.facilityId;
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [operatorUserId, setOperatorUserId] = useState("");
  const [doctorUserId, setDoctorUserId] = useState("");
  const [revokeTarget, setRevokeTarget] = useState<{ kind: MembershipKind; membershipId: string } | null>(null);
  const [reviewTarget, setReviewTarget] = useState<{ requestId: string; action: "approve" | "reject" } | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");

  const enabled = Boolean(facilityId) && user?.role === "admin";

  const facilityQuery = useQuery({
    queryKey: ["admin-facility", facilityId],
    queryFn: () => adminFacilitiesApi.list({ limit: 50 }).then((res) => res.data.find((f) => f.id === facilityId) ?? null),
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

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["admin-facility-operators", facilityId] });
    void queryClient.invalidateQueries({ queryKey: ["admin-facility-doctors", facilityId] });
    void queryClient.invalidateQueries({ queryKey: ["admin-facility-requests", facilityId] });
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
    onError: (error) => toast.error(getApiErrorMessage(error)),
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
    onError: (error) => toast.error(getApiErrorMessage(error)),
  });

  if (user && user.role !== "admin") {
    return <ErrorState message="This page is available to administrators only." />;
  }

  const facility = facilityQuery.data;
  const operators = operatorsQuery.data?.data ?? [];
  const doctors = doctorsQuery.data?.data ?? [];
  const requests = requestsQuery.data?.data ?? [];

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">
          {facility?.name ?? "Facility details"}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Manage operator assignments, doctor affiliations and change requests.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Operators</CardTitle>
          <CardDescription>Assign an active verified operator account by user ID.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-wrap items-end gap-3">
            <FormField id="assign-operator" label="Operator user ID" className="min-w-64 flex-1">
              <Input
                id="assign-operator"
                value={operatorUserId}
                onChange={(event) => setOperatorUserId(event.target.value)}
                placeholder="24-character user ID"
              />
            </FormField>
            <Button
              disabled={operatorUserId.trim().length !== 24 || assignMutation.isPending}
              onClick={() => assignMutation.mutate({ kind: "operators", userId: operatorUserId.trim() })}
            >
              Assign operator
            </Button>
          </div>
          {operatorsQuery.isLoading ? (
            <Skeleton className="h-20 w-full" />
          ) : operatorsQuery.isError ? (
            <ErrorState message={getApiErrorMessage(operatorsQuery.error)} onRetry={() => void operatorsQuery.refetch()} />
          ) : operators.length === 0 ? (
            <EmptyState title="No operators assigned" />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User ID</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {operators.map((membership) => (
                  <TableRow key={membership.id}>
                    <TableCell className="font-mono text-xs">{membership.userId}</TableCell>
                    <TableCell><StatusBadge status={membership.status} /></TableCell>
                    <TableCell>
                      <Button
                        size="sm"
                        variant="destructive"
                        disabled={membership.status !== "active"}
                        onClick={() => setRevokeTarget({ kind: "operators", membershipId: membership.id })}
                      >
                        Revoke
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Doctors</CardTitle>
          <CardDescription>Affiliate an approved verified doctor account by user ID.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-wrap items-end gap-3">
            <FormField id="assign-doctor" label="Doctor user ID" className="min-w-64 flex-1">
              <Input
                id="assign-doctor"
                value={doctorUserId}
                onChange={(event) => setDoctorUserId(event.target.value)}
                placeholder="24-character user ID"
              />
            </FormField>
            <Button
              disabled={doctorUserId.trim().length !== 24 || assignMutation.isPending}
              onClick={() => assignMutation.mutate({ kind: "doctors", userId: doctorUserId.trim() })}
            >
              Affiliate doctor
            </Button>
          </div>
          {doctorsQuery.isLoading ? (
            <Skeleton className="h-20 w-full" />
          ) : doctorsQuery.isError ? (
            <ErrorState message={getApiErrorMessage(doctorsQuery.error)} onRetry={() => void doctorsQuery.refetch()} />
          ) : doctors.length === 0 ? (
            <EmptyState title="No doctors affiliated" />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User ID</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {doctors.map((membership) => (
                  <TableRow key={membership.id}>
                    <TableCell className="font-mono text-xs">{membership.userId}</TableCell>
                    <TableCell><StatusBadge status={membership.status} /></TableCell>
                    <TableCell>
                      <Button
                        size="sm"
                        variant="destructive"
                        disabled={membership.status !== "active"}
                        onClick={() => setRevokeTarget({ kind: "doctors", membershipId: membership.id })}
                      >
                        Revoke
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Change requests</CardTitle>
          <CardDescription>Approve or reject operator-submitted profile changes.</CardDescription>
        </CardHeader>
        <CardContent>
          {requestsQuery.isLoading ? (
            <Skeleton className="h-20 w-full" />
          ) : requestsQuery.isError ? (
            <ErrorState message={getApiErrorMessage(requestsQuery.error)} onRetry={() => void requestsQuery.refetch()} />
          ) : requests.length === 0 ? (
            <EmptyState title="No change requests" />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Status</TableHead>
                  <TableHead>Proposed changes</TableHead>
                  <TableHead>Reason</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {requests.map((request) => (
                  <TableRow key={request.id}>
                    <TableCell><StatusBadge status={request.status} /></TableCell>
                    <TableCell>
                      {Object.entries(request.proposedChanges)
                        .map(([key, value]) => `${key}: ${value}`)
                        .join(", ")}
                    </TableCell>
                    <TableCell>{request.rejectionReason ?? "—"}</TableCell>
                    <TableCell>
                      {request.status === "pending" ? (
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            onClick={() => setReviewTarget({ requestId: request.id, action: "approve" })}
                          >
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => setReviewTarget({ requestId: request.id, action: "reject" })}
                          >
                            Reject
                          </Button>
                        </div>
                      ) : (
                        "—"
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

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
        title={reviewTarget?.action === "approve" ? "Approve change request" : "Reject change request"}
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
          if (reviewTarget.action === "reject" && rejectionReason.trim().length < 3) {
            toast.error("Rejection reason must be at least 3 characters.");
            return;
          }
          reviewMutation.mutate(reviewTarget);
        }}
      />
      {reviewTarget?.action === "reject" ? (
        <div className="fixed inset-x-0 bottom-4 z-50 mx-auto max-w-md px-4">
          <Card>
            <CardContent className="p-4">
              <FormField id="rejection-reason" label="Rejection reason" required>
                <Input
                  id="rejection-reason"
                  value={rejectionReason}
                  onChange={(event) => setRejectionReason(event.target.value)}
                />
              </FormField>
            </CardContent>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
