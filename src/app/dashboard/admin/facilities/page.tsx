"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { StatusBadge } from "@/components/ui/status-badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { adminFacilitiesApi } from "@/lib/api/facilities";
import { useAuth } from "@/lib/auth/session";

export default function AdminFacilitiesPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [newFacility, setNewFacility] = useState({
    name: "",
    type: "clinic",
    address: "",
    city: "",
  });
  const [statusTarget, setStatusTarget] = useState<{ id: string; name: string; next: "active" | "suspended" } | null>(null);

  const query = {
    limit: 20,
    search: search.trim() || undefined,
    status: statusFilter === "all" ? undefined : statusFilter,
  };

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["admin-facilities", query],
    queryFn: () => adminFacilitiesApi.list(query),
    enabled: user?.role === "admin",
  });

  const createMutation = useMutation({
    mutationFn: () =>
      adminFacilitiesApi.create({
        name: newFacility.name.trim(),
        type: newFacility.type,
        address: newFacility.address.trim(),
        city: newFacility.city.trim(),
        departmentIds: [],
      }),
    onSuccess: () => {
      toast.success("Facility created.");
      setNewFacility({ name: "", type: "clinic", address: "", city: "" });
      void queryClient.invalidateQueries({ queryKey: ["admin-facilities"] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const statusMutation = useMutation({
    mutationFn: (target: { id: string; next: "active" | "suspended" }) =>
      adminFacilitiesApi.setStatus(target.id, target.next),
    onSuccess: () => {
      toast.success("Facility status updated.");
      setStatusTarget(null);
      void queryClient.invalidateQueries({ queryKey: ["admin-facilities"] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  if (user && user.role !== "admin") {
    return <ErrorState message="This page is available to administrators only." />;
  }

  const canCreate =
    newFacility.name.trim().length >= 2 &&
    newFacility.address.trim().length >= 5 &&
    newFacility.city.trim().length >= 2;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Facility management</h1>
        <p className="mt-1 text-sm text-slate-600">
          Create facilities, manage status, and open a facility to manage operators, doctors and change requests.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Create facility</CardTitle>
          <CardDescription>New facilities start as active.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-5">
          <FormField id="new-name" label="Name" required>
            <Input
              id="new-name"
              value={newFacility.name}
              onChange={(event) => setNewFacility((f) => ({ ...f, name: event.target.value }))}
            />
          </FormField>
          <FormField id="new-type" label="Type" required>
            <Select
              value={newFacility.type}
              onValueChange={(value) => setNewFacility((f) => ({ ...f, type: value }))}
            >
              <SelectTrigger id="new-type">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="clinic">Clinic</SelectItem>
                <SelectItem value="hospital">Hospital</SelectItem>
                <SelectItem value="diagnostic_center">Diagnostic Center</SelectItem>
              </SelectContent>
            </Select>
          </FormField>
          <FormField id="new-address" label="Address" required>
            <Input
              id="new-address"
              value={newFacility.address}
              onChange={(event) => setNewFacility((f) => ({ ...f, address: event.target.value }))}
            />
          </FormField>
          <FormField id="new-city" label="City" required>
            <Input
              id="new-city"
              value={newFacility.city}
              onChange={(event) => setNewFacility((f) => ({ ...f, city: event.target.value }))}
            />
          </FormField>
          <div className="flex items-end">
            <Button
              className="w-full"
              disabled={!canCreate || createMutation.isPending}
              onClick={() => createMutation.mutate()}
            >
              {createMutation.isPending ? "Creating…" : "Create"}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="grid gap-4 p-4 md:grid-cols-3">
          <FormField id="admin-facility-search" label="Search by name">
            <Input
              id="admin-facility-search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Facility name"
            />
          </FormField>
          <FormField id="admin-facility-status" label="Status">
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger id="admin-facility-status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="suspended">Suspended</SelectItem>
              </SelectContent>
            </Select>
          </FormField>
        </CardContent>
      </Card>

      {isLoading ? (
        <Skeleton className="h-40 w-full" />
      ) : isError ? (
        <ErrorState message={getApiErrorMessage(error)} onRetry={() => void refetch()} />
      ) : !data || data.data.length === 0 ? (
        <EmptyState title="No facilities found" />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>City</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.data.map((facility) => (
              <TableRow key={facility.id}>
                <TableCell className="font-medium">{facility.name}</TableCell>
                <TableCell>{facility.type === "clinic" ? "Clinic" : "Diagnostic Center"}</TableCell>
                <TableCell>{facility.city}</TableCell>
                <TableCell>
                  <StatusBadge status={facility.status} />
                </TableCell>
                <TableCell>
                  <div className="flex flex-wrap gap-2">
                    <Button asChild size="sm" variant="outline">
                      <Link href={`/dashboard/admin/facilities/${facility.id}`}>Manage</Link>
                    </Button>
                    <Button
                      size="sm"
                      variant={facility.status === "active" ? "destructive" : "secondary"}
                      onClick={() =>
                        setStatusTarget({
                          id: facility.id,
                          name: facility.name,
                          next: facility.status === "active" ? "suspended" : "active",
                        })
                      }
                    >
                      {facility.status === "active" ? "Suspend" : "Activate"}
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <ConfirmDialog
        open={Boolean(statusTarget)}
        onOpenChange={(open) => {
          if (!open) setStatusTarget(null);
        }}
        title={statusTarget?.next === "suspended" ? "Suspend facility" : "Activate facility"}
        description={
          statusTarget?.next === "suspended"
            ? `${statusTarget.name} will be suspended and hidden from public discovery.`
            : `${statusTarget?.name ?? "Facility"} will become active again.`
        }
        confirmLabel={statusTarget?.next === "suspended" ? "Suspend" : "Activate"}
        destructive={statusTarget?.next === "suspended"}
        isPending={statusMutation.isPending}
        onConfirm={() => {
          if (statusTarget) statusMutation.mutate({ id: statusTarget.id, next: statusTarget.next });
        }}
      />
    </div>
  );
}
