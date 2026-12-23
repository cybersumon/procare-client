"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/status-badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { operatorFacilitiesApi } from "@/lib/api/facilities";
import { useAuth } from "@/lib/auth/session";
import { formatCurrency } from "@/lib/utils";

const EDITABLE_FIELDS = [
  { key: "name", label: "Name" },
  { key: "address", label: "Address" },
  { key: "city", label: "City" },
  { key: "phone", label: "Phone" },
  { key: "email", label: "Email" },
  { key: "website", label: "Website" },
  { key: "description", label: "Description" },
] as const;

export default function OperatorFacilityDetailPage() {
  const params = useParams<{ facilityId: string }>();
  const facilityId = params.facilityId;
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [changes, setChanges] = useState<Record<string, string>>({});

  const facilityQuery = useQuery({
    queryKey: ["operator-facility", facilityId],
    queryFn: () => operatorFacilitiesApi.get(facilityId),
    enabled: Boolean(facilityId) && user?.role === "operator",
  });

  const analyticsQuery = useQuery({
    queryKey: ["operator-facility-analytics", facilityId],
    queryFn: () => operatorFacilitiesApi.analytics(facilityId),
    enabled: Boolean(facilityId) && user?.role === "operator",
  });

  const requestsQuery = useQuery({
    queryKey: ["operator-facility-requests", facilityId],
    queryFn: () => operatorFacilitiesApi.changeRequests(facilityId, { limit: 20 }),
    enabled: Boolean(facilityId) && user?.role === "operator",
  });

  const submitMutation = useMutation({
    mutationFn: () => {
      const payload: Record<string, string> = {};
      for (const [key, value] of Object.entries(changes)) {
        if (value.trim()) payload[key] = value.trim();
      }
      return operatorFacilitiesApi.createChangeRequest(facilityId, payload);
    },
    onSuccess: () => {
      toast.success("Change request submitted for admin review.");
      setChanges({});
      void queryClient.invalidateQueries({ queryKey: ["operator-facility-requests", facilityId] });
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  });

  if (user && user.role !== "operator") {
    return <ErrorState message="This page is available to facility operators only." />;
  }

  const facility = facilityQuery.data?.data;
  const analytics = analyticsQuery.data?.data;
  const requests = requestsQuery.data?.data ?? [];
  const hasChanges = Object.values(changes).some((value) => value.trim().length > 0);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">
          {facility?.name ?? "Facility dashboard"}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          {facility ? `${facility.address}, ${facility.city}` : "Loading facility details…"}
        </p>
      </div>

      {facilityQuery.isLoading ? (
        <Skeleton className="h-32 w-full" />
      ) : facilityQuery.isError ? (
        <ErrorState
          message={getApiErrorMessage(facilityQuery.error)}
          onRetry={() => void facilityQuery.refetch()}
        />
      ) : null}

      <section className="grid gap-4 md:grid-cols-3">
        {analyticsQuery.isLoading ? (
          <>
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </>
        ) : analyticsQuery.isError ? (
          <div className="md:col-span-3">
            <ErrorState
              message={getApiErrorMessage(analyticsQuery.error)}
              onRetry={() => void analyticsQuery.refetch()}
            />
          </div>
        ) : analytics ? (
          <>
            <Card>
              <CardHeader>
                <CardDescription>Total appointments</CardDescription>
                <CardTitle className="text-2xl">{analytics.totalAppointments}</CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader>
                <CardDescription>Verified revenue</CardDescription>
                <CardTitle className="text-2xl">
                  {formatCurrency(analytics.revenue, analytics.currency)}
                </CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader>
                <CardDescription>Paid appointments</CardDescription>
                <CardTitle className="text-2xl">{analytics.paidAppointmentCount}</CardTitle>
              </CardHeader>
            </Card>
          </>
        ) : null}
      </section>

      {analytics && analytics.monthly.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Monthly appointment volume</CardTitle>
            <CardDescription>Grouped by scheduled month (Asia/Dhaka).</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Month</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead>Pending</TableHead>
                  <TableHead>Confirmed</TableHead>
                  <TableHead>In Progress</TableHead>
                  <TableHead>Completed</TableHead>
                  <TableHead>Cancelled</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {analytics.monthly.map((row) => (
                  <TableRow key={row.month}>
                    <TableCell>{row.month}</TableCell>
                    <TableCell>{row.total}</TableCell>
                    <TableCell>{row.pending}</TableCell>
                    <TableCell>{row.confirmed}</TableCell>
                    <TableCell>{row.inProgress}</TableCell>
                    <TableCell>{row.completed}</TableCell>
                    <TableCell>{row.cancelled}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Request a profile change</CardTitle>
          <CardDescription>
            Changes are reviewed by an admin. Leave fields blank to keep them unchanged.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          {EDITABLE_FIELDS.map((field) => (
            <FormField key={field.key} id={`change-${field.key}`} label={field.label}>
              <Input
                id={`change-${field.key}`}
                value={changes[field.key] ?? ""}
                onChange={(event) =>
                  setChanges((current) => ({ ...current, [field.key]: event.target.value }))
                }
              />
            </FormField>
          ))}
          <div className="md:col-span-2">
            <Button
              onClick={() => submitMutation.mutate()}
              disabled={!hasChanges || submitMutation.isPending}
            >
              {submitMutation.isPending ? "Submitting…" : "Submit change request"}
            </Button>
          </div>
        </CardContent>
      </Card>

      <section>
        <h2 className="mb-3 text-lg font-semibold text-slate-900">My change requests</h2>
        {requestsQuery.isLoading ? (
          <Skeleton className="h-24 w-full" />
        ) : requestsQuery.isError ? (
          <ErrorState
            message={getApiErrorMessage(requestsQuery.error)}
            onRetry={() => void requestsQuery.refetch()}
          />
        ) : requests.length === 0 ? (
          <EmptyState title="No change requests yet" />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Submitted</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Proposed changes</TableHead>
                <TableHead>Rejection reason</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {requests.map((request) => (
                <TableRow key={request.id}>
                  <TableCell>{new Date(request.createdAt).toLocaleDateString()}</TableCell>
                  <TableCell>
                    <StatusBadge status={request.status} />
                  </TableCell>
                  <TableCell>
                    {Object.entries(request.proposedChanges)
                      .map(([key, value]) => `${key}: ${value}`)
                      .join(", ")}
                  </TableCell>
                  <TableCell>{request.rejectionReason ?? "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </section>
    </div>
  );
}
