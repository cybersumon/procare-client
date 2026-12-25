"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { Search, Stethoscope } from "lucide-react";

import { PatientStatusPill } from "@/components/patient/patient-ui";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Pagination } from "@/components/ui/pagination";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { adminUsersApi, type AdminUser } from "@/lib/api/admin";
import { adminDoctorsApi } from "@/lib/api/doctors";
import { useAuth } from "@/lib/auth/session";
import {
  canToggleAccountStatus,
  nextAccountStatus,
  resolveAccountStatus,
  verificationLabel,
  verificationTone,
} from "@/lib/admin";
import { isOptimizableImage } from "@/lib/media";
import { formatCurrency } from "@/lib/utils";

type VerificationFilter = "all" | "pending" | "approved" | "rejected";
type AccountFilter = "all" | "active" | "suspended";

const VERIFICATION_FILTERS: Array<{ key: VerificationFilter; label: string }> = [
  { key: "all", label: "All Verification" },
  { key: "approved", label: "Verified" },
  { key: "pending", label: "Pending" },
  { key: "rejected", label: "Rejected" },
];

const ACCOUNT_FILTERS: Array<{ key: AccountFilter; label: string }> = [
  { key: "all", label: "All Accounts" },
  { key: "active", label: "Active" },
  { key: "suspended", label: "Suspended" },
];

export default function AdminDoctorsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [verification, setVerification] = useState<VerificationFilter>("all");
  const [account, setAccount] = useState<AccountFilter>("all");
  const [page, setPage] = useState(1);
  const [statusTarget, setStatusTarget] = useState<AdminUser | null>(null);

  const doctorsQuery = useQuery({
    queryKey: ["admin-doctors", verification, search, page],
    queryFn: () =>
      adminDoctorsApi.list({
        page,
        limit: 10,
        ...(verification === "all" ? {} : { status: verification }),
        ...(search.trim() ? { search: search.trim() } : {}),
      }),
    enabled: user?.role === "admin",
  });

  // Account status doctor role-এর জন্য আলাদা query (verification থেকে স্বতন্ত্র)।
  // Backend doctor-applications endpoint account status filter দেয় না, তাই
  // doctor role-এর account list থেকে userId → accountStatus map বানাই।
  const accountsQuery = useQuery({
    queryKey: ["admin-doctor-accounts"],
    queryFn: () => adminUsersApi.list({ role: "doctor", limit: 50 }),
    enabled: user?.role === "admin",
    retry: false,
  });

  const statusMutation = useMutation({
    mutationFn: (target: AdminUser) =>
      adminUsersApi.setStatus(target.id, nextAccountStatus(target)),
    onSuccess: () => {
      toast.success("Account status updated.");
      setStatusTarget(null);
      void queryClient.invalidateQueries({ queryKey: ["admin-doctor-accounts"] });
    },
    onError: (error) => {
      setStatusTarget(null);
      toast.error(getApiErrorMessage(error));
    },
  });

  const accountByUserId = useMemo(() => {
    const map = new Map<string, AdminUser>();
    for (const item of accountsQuery.data?.data ?? []) map.set(item.id, item);
    return map;
  }, [accountsQuery.data]);

  if (user && user.role !== "admin") {
    return <ErrorState message="This page is available to administrators only." />;
  }

  const allDoctors = doctorsQuery.data?.data ?? [];
  const total = doctorsQuery.data?.total ?? 0;
  const limit = doctorsQuery.data?.limit ?? 10;

  // Account status filter — backend doctor-applications endpoint এই filter দেয় না,
  // তাই লোড হওয়া page-এর rows account map দিয়ে filter করি (server-side নয়)।
  const doctors =
    account === "all"
      ? allDoctors
      : allDoctors.filter((doctor) => {
          const record = accountByUserId.get(doctor.userId);
          if (!record) return false;
          return resolveAccountStatus(record) === account;
        });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
            Doctor Management
          </h1>
          <p className="font-sans text-body-md text-on-surface-variant">
            {doctorsQuery.isLoading
              ? "Loading doctors…"
              : doctorsQuery.isError
                ? "Doctor records unavailable"
                : `${total} doctor record${total === 1 ? "" : "s"}`}
          </p>
        </div>
        <Link
          href="/dashboard/admin/doctors/verification"
          className="inline-flex items-center gap-1.5 rounded-full bg-deep-teal px-4 py-2 font-sans text-label-md text-on-primary transition-colors hover:bg-primary"
        >
          Approval Center
        </Link>
      </div>

      <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-1 overflow-x-auto" role="tablist" aria-label="Filter by verification status">
            {VERIFICATION_FILTERS.map((item) => {
              const active = verification === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setVerification(item.key);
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
            <span className="sr-only">Search doctors</span>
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
              placeholder="Name, specialty, clinic or city..."
              className="w-full rounded-full border border-outline bg-background py-1.5 pl-9 pr-4 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </label>
        </div>
        <div className="flex items-center gap-1 overflow-x-auto" role="tablist" aria-label="Filter by account status">
          {ACCOUNT_FILTERS.map((item) => {
            const active = account === item.key;
            return (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setAccount(item.key)}
                className={`shrink-0 rounded-full border px-3 py-1 font-sans text-label-md transition-colors ${
                  active
                    ? "border-deep-teal bg-soft-mint text-deep-teal"
                    : "border-outline text-on-surface-variant hover:bg-surface-container"
                }`}
              >
                {item.label}
              </button>
            );
          })}
          {account !== "all" ? (
            <span className="ml-1 font-sans text-label-sm text-on-surface-variant">
              Filters the current page only
            </span>
          ) : null}
        </div>
      </section>

      {doctorsQuery.isLoading ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-20 w-full rounded-xl" />
          <Skeleton className="h-20 w-full rounded-xl" />
        </div>
      ) : doctorsQuery.isError ? (
        <ErrorState
          message={getApiErrorMessage(doctorsQuery.error)}
          onRetry={() => void doctorsQuery.refetch()}
        />
      ) : doctors.length === 0 ? (
        <EmptyState
          title="No doctors found"
          description="Try a different search term or filter."
        />
      ) : (
        <>
          {/* Desktop table */}
          <section className="hidden overflow-hidden rounded-xl border border-outline bg-surface lg:block">
            <table className="w-full border-collapse text-left">
              <thead className="border-b border-outline bg-background">
                <tr>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Doctor</th>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Specialty &amp; Qualifications</th>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Fee</th>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Verification</th>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Account</th>
                  <th className="px-5 py-3 text-right font-sans text-label-md text-on-surface-variant">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline">
                {doctors.map((doctor) => {
                  const accountRecord = accountByUserId.get(doctor.userId);
                  const accountStatus = accountRecord ? resolveAccountStatus(accountRecord) : null;
                  const canToggle = accountRecord ? canToggleAccountStatus(user?.id, accountRecord) : false;
                  return (
                    <tr key={doctor.id}>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <span className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border border-mint-accent bg-soft-mint">
                            {isOptimizableImage(doctor.avatarUrl) ? (
                              <Image
                                src={doctor.avatarUrl}
                                alt={doctor.name}
                                fill
                                sizes="44px"
                                className="object-cover object-top"
                              />
                            ) : (
                              <Stethoscope className="h-5 w-5 text-deep-teal" aria-hidden="true" />
                            )}
                          </span>
                          <div className="flex min-w-0 flex-col">
                            <span className="truncate font-sans text-label-lg text-on-surface">
                              {doctor.name}
                            </span>
                            <span className="truncate font-sans text-body-sm text-on-surface-variant">
                              {doctor.city}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex flex-col">
                          <span className="font-sans text-body-sm text-on-surface">
                            {doctor.specialty}
                          </span>
                          <span className="font-sans text-body-sm text-on-surface-variant">
                            {doctor.qualifications}
                          </span>
                        </div>
                      </td>
                      <td className="px-5 py-4 font-sans text-body-sm tabular-nums text-on-surface">
                        {formatCurrency(doctor.consultationFee)}
                      </td>
                      <td className="px-5 py-4">
                        <PatientStatusPill
                          label={verificationLabel(doctor.verificationStatus)}
                          tone={verificationTone(doctor.verificationStatus)}
                        />
                      </td>
                      <td className="px-5 py-4">
                        {accountStatus ? (
                          <PatientStatusPill
                            label={accountStatus === "active" ? "Active" : "Suspended"}
                            tone={accountStatus === "active" ? "success" : "danger"}
                          />
                        ) : (
                          <span className="font-sans text-body-sm text-on-surface-variant">
                            Not loaded
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex flex-wrap items-center justify-end gap-2">
                          <Link
                            href={`/dashboard/admin/doctors/${doctor.id}`}
                            className="whitespace-nowrap rounded-full bg-deep-teal px-4 py-1.5 font-sans text-label-md text-on-primary transition-colors hover:bg-primary"
                          >
                            View Doctor
                          </Link>
                          {doctor.verificationStatus === "pending" ? (
                            <Link
                              href="/dashboard/admin/doctors/verification"
                              className="whitespace-nowrap rounded-full border border-outline px-4 py-1.5 font-sans text-label-md text-on-surface transition-colors hover:bg-surface-container"
                            >
                              Review
                            </Link>
                          ) : null}
                          {canToggle && accountRecord ? (
                            <button
                              type="button"
                              onClick={() => setStatusTarget(accountRecord)}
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
            {doctors.map((doctor) => {
              const accountRecord = accountByUserId.get(doctor.userId);
              const accountStatus = accountRecord ? resolveAccountStatus(accountRecord) : null;
              const canToggle = accountRecord ? canToggleAccountStatus(user?.id, accountRecord) : false;
              return (
                <article
                  key={doctor.id}
                  className="flex flex-col gap-2 rounded-xl border border-outline bg-surface p-4"
                >
                  <div className="flex items-center gap-3">
                    <span className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border border-mint-accent bg-soft-mint">
                      {isOptimizableImage(doctor.avatarUrl) ? (
                        <Image
                          src={doctor.avatarUrl}
                          alt={doctor.name}
                          fill
                          sizes="44px"
                          className="object-cover object-top"
                        />
                      ) : (
                        <Stethoscope className="h-5 w-5 text-deep-teal" aria-hidden="true" />
                      )}
                    </span>
                    <div className="flex min-w-0 flex-col">
                      <span className="truncate font-sans text-label-lg text-on-surface">
                        {doctor.name}
                      </span>
                      <span className="truncate font-sans text-body-sm text-on-surface-variant">
                        {doctor.specialty}
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <PatientStatusPill
                      label={verificationLabel(doctor.verificationStatus)}
                      tone={verificationTone(doctor.verificationStatus)}
                    />
                    {accountStatus ? (
                      <PatientStatusPill
                        label={accountStatus === "active" ? "Active" : "Suspended"}
                        tone={accountStatus === "active" ? "success" : "danger"}
                      />
                    ) : null}
                    <span className="font-sans text-body-sm tabular-nums text-on-surface-variant">
                      {formatCurrency(doctor.consultationFee)}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <Link
                      href={`/dashboard/admin/doctors/${doctor.id}`}
                      className="rounded-full bg-deep-teal px-4 py-1.5 font-sans text-label-md text-on-primary"
                    >
                      View Doctor
                    </Link>
                    {canToggle && accountRecord ? (
                      <button
                        type="button"
                        onClick={() => setStatusTarget(accountRecord)}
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
            ? "Suspend doctor account"
            : "Reactivate doctor account"
        }
        description={
          statusTarget && nextAccountStatus(statusTarget) === "suspended"
            ? `${statusTarget.name} will be suspended and all active sessions will be revoked. Professional verification status is unchanged.`
            : `${statusTarget?.name ?? "Doctor"} will be able to sign in again.`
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
