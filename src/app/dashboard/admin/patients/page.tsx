"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { Search } from "lucide-react";

import { PatientStatusPill } from "@/components/patient/patient-ui";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Pagination } from "@/components/ui/pagination";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { adminUsersApi, type AdminUser } from "@/lib/api/admin";
import { useAuth } from "@/lib/auth/session";
import { canToggleAccountStatus, nextAccountStatus, resolveAccountStatus } from "@/lib/admin";
import { formatDhakaDateTime } from "@/lib/booking";

type StatusFilter = "all" | "active" | "suspended";

const FILTERS: Array<{ key: StatusFilter; label: string }> = [
  { key: "all", label: "All" },
  { key: "active", label: "Active" },
  { key: "suspended", label: "Suspended" },
];

export default function AdminPatientsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [page, setPage] = useState(1);
  const [statusTarget, setStatusTarget] = useState<AdminUser | null>(null);

  const query = {
    page,
    limit: 10,
    role: "user" as const,
    ...(search.trim() ? { search: search.trim() } : {}),
    ...(status === "all" ? {} : { status }),
  };

  const patientsQuery = useQuery({
    queryKey: ["admin-patients", query],
    queryFn: () => adminUsersApi.list(query),
    enabled: user?.role === "admin",
  });

  const statusMutation = useMutation({
    mutationFn: (target: AdminUser) =>
      adminUsersApi.setStatus(target.id, nextAccountStatus(target)),
    onSuccess: () => {
      toast.success("Account status updated.");
      setStatusTarget(null);
      void queryClient.invalidateQueries({ queryKey: ["admin-patients"] });
    },
    onError: (error) => {
      setStatusTarget(null);
      toast.error(getApiErrorMessage(error));
    },
  });

  if (user && user.role !== "admin") {
    return <ErrorState message="This page is available to administrators only." />;
  }

  const patients = patientsQuery.data?.data ?? [];
  const total = patientsQuery.data?.total ?? 0;
  const limit = patientsQuery.data?.limit ?? 10;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
          Patient Management
        </h1>
        <p className="font-sans text-body-md text-on-surface-variant">
          {patientsQuery.isLoading
            ? "Loading registered patients…"
            : patientsQuery.isError
              ? "Registered patients unavailable"
              : `${total} registered patient${total === 1 ? "" : "s"}`}
        </p>
      </div>

      <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-1 overflow-x-auto" role="tablist" aria-label="Filter by account status">
          {FILTERS.map((item) => {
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
        <label className="relative w-full lg:w-72">
          <span className="sr-only">Search patients</span>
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
            placeholder="Search name or email..."
            className="w-full rounded-full border border-outline bg-background py-1.5 pl-9 pr-4 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </label>
      </section>

      {patientsQuery.isLoading ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-16 w-full rounded-xl" />
        </div>
      ) : patientsQuery.isError ? (
        <ErrorState
          message={getApiErrorMessage(patientsQuery.error)}
          onRetry={() => void patientsQuery.refetch()}
        />
      ) : patients.length === 0 ? (
        <EmptyState
          title="No patients found"
          description="Try a different search term or status filter."
        />
      ) : (
        <>
          {/* Desktop table */}
          <section className="hidden overflow-hidden rounded-xl border border-outline bg-surface lg:block">
            <table className="w-full border-collapse text-left">
              <thead className="border-b border-outline bg-background">
                <tr>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Patient</th>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Email</th>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Verification</th>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Registered</th>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Status</th>
                  <th className="px-5 py-3 text-right font-sans text-label-md text-on-surface-variant">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline">
                {patients.map((patient) => {
                  const accountStatus = resolveAccountStatus(patient);
                  const canToggle = canToggleAccountStatus(user?.id, patient);
                  return (
                    <tr key={patient.id}>
                      <td className="px-5 py-4 font-sans text-label-lg text-on-surface">
                        {patient.name}
                      </td>
                      <td className="px-5 py-4 font-sans text-body-sm text-on-surface-variant">
                        {patient.email}
                      </td>
                      <td className="px-5 py-4">
                        <PatientStatusPill
                          label={patient.emailVerified ? "Verified" : "Unverified"}
                          tone={patient.emailVerified ? "success" : "muted"}
                        />
                      </td>
                      <td className="px-5 py-4 font-sans text-body-sm tabular-nums text-on-surface">
                        {formatDhakaDateTime(patient.createdAt)}
                      </td>
                      <td className="px-5 py-4">
                        <PatientStatusPill
                          label={accountStatus === "active" ? "Active" : "Suspended"}
                          tone={accountStatus === "active" ? "success" : "danger"}
                        />
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex flex-wrap items-center justify-end gap-2">
                          <Link
                            href={`/dashboard/admin/patients/${patient.id}`}
                            className="whitespace-nowrap rounded-full bg-deep-teal px-4 py-1.5 font-sans text-label-md text-on-primary transition-colors hover:bg-primary"
                          >
                            View Details
                          </Link>
                          {canToggle ? (
                            <button
                              type="button"
                              onClick={() => setStatusTarget(patient)}
                              className={`whitespace-nowrap rounded-full border px-4 py-1.5 font-sans text-label-md transition-colors ${
                                accountStatus === "active"
                                  ? "border-error/40 text-error hover:bg-surface-container"
                                  : "border-outline text-on-surface hover:bg-surface-container"
                              }`}
                            >
                              {accountStatus === "active" ? "Suspend" : "Reactivate"}
                            </button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>

          {/* Mobile cards */}
          <div className="flex flex-col gap-3 lg:hidden">
            {patients.map((patient) => {
              const accountStatus = resolveAccountStatus(patient);
              const canToggle = canToggleAccountStatus(user?.id, patient);
              return (
                <article
                  key={patient.id}
                  className="flex flex-col gap-2 rounded-xl border border-outline bg-surface p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-sans text-label-lg text-on-surface">{patient.name}</span>
                    <PatientStatusPill
                      label={accountStatus === "active" ? "Active" : "Suspended"}
                      tone={accountStatus === "active" ? "success" : "danger"}
                    />
                  </div>
                  <span className="break-all font-sans text-body-sm text-on-surface-variant">
                    {patient.email}
                  </span>
                  <span className="font-sans text-body-sm tabular-nums text-on-surface-variant">
                    Registered {formatDhakaDateTime(patient.createdAt)}
                  </span>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <Link
                      href={`/dashboard/admin/patients/${patient.id}`}
                      className="rounded-full bg-deep-teal px-4 py-1.5 font-sans text-label-md text-on-primary"
                    >
                      View Details
                    </Link>
                    {canToggle ? (
                      <button
                        type="button"
                        onClick={() => setStatusTarget(patient)}
                        className={`rounded-full border px-4 py-1.5 font-sans text-label-md ${
                          accountStatus === "active"
                            ? "border-error/40 text-error"
                            : "border-outline text-on-surface"
                        }`}
                      >
                        {accountStatus === "active" ? "Suspend" : "Reactivate"}
                      </button>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>

          <Pagination page={page} limit={limit} total={total} onPageChange={setPage} />
        </>
      )}

      <ConfirmDialog
        open={Boolean(statusTarget)}
        onOpenChange={(open) => {
          if (!open) setStatusTarget(null);
        }}
        title={
          statusTarget && nextAccountStatus(statusTarget) === "suspended"
            ? "Suspend patient account"
            : "Reactivate patient account"
        }
        description={
          statusTarget && nextAccountStatus(statusTarget) === "suspended"
            ? `${statusTarget.name} will be suspended and all active sessions will be revoked.`
            : `${statusTarget?.name ?? "Patient"} will be able to sign in again.`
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
