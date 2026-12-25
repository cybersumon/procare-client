"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { Eye, EyeOff, Loader2, Search, UserPlus } from "lucide-react";

import { PatientStatusPill } from "@/components/patient/patient-ui";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Pagination } from "@/components/ui/pagination";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { adminOperatorsApi, adminUsersApi, type AdminUser } from "@/lib/api/admin";
import { useAuth } from "@/lib/auth/session";
import { canToggleAccountStatus, nextAccountStatus, resolveAccountStatus } from "@/lib/admin";
import { formatDhakaDateTime } from "@/lib/booking";
import { passwordSchema } from "@/lib/validation/auth";

type StatusFilter = "all" | "active" | "suspended";

const FILTERS: Array<{ key: StatusFilter; label: string }> = [
  { key: "all", label: "All" },
  { key: "active", label: "Active" },
  { key: "suspended", label: "Suspended" },
];

export default function AdminOperatorsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [page, setPage] = useState(1);
  const [statusTarget, setStatusTarget] = useState<AdminUser | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({ name: "", email: "", password: "" });
  const [createErrors, setCreateErrors] = useState<{
    name?: string;
    email?: string;
    password?: string;
  }>({});
  const [showPassword, setShowPassword] = useState(false);

  const query = {
    page,
    limit: 10,
    role: "operator" as const,
    ...(search.trim() ? { search: search.trim() } : {}),
    ...(status === "all" ? {} : { status }),
  };

  const operatorsQuery = useQuery({
    queryKey: ["admin-operators", query],
    queryFn: () => adminUsersApi.list(query),
    enabled: user?.role === "admin",
  });

  const statusMutation = useMutation({
    mutationFn: (target: AdminUser) =>
      adminUsersApi.setStatus(target.id, nextAccountStatus(target)),
    onSuccess: () => {
      toast.success("Account status updated.");
      setStatusTarget(null);
      void queryClient.invalidateQueries({ queryKey: ["admin-operators"] });
    },
    onError: (error) => {
      setStatusTarget(null);
      toast.error(getApiErrorMessage(error));
    },
  });

  const createMutation = useMutation({
    mutationFn: () =>
      adminOperatorsApi.create({
        name: createForm.name.trim(),
        email: createForm.email.trim(),
        password: createForm.password,
      }),
    onSuccess: (result) => {
      toast.success(`Operator account created for ${result.data.email}.`);
      setCreateOpen(false);
      setCreateForm({ name: "", email: "", password: "" });
      setCreateErrors({});
      setShowPassword(false);
      void queryClient.invalidateQueries({ queryKey: ["admin-operators"] });
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  });

  const handleCreateSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (createMutation.isPending) return;
    const next: { name?: string; email?: string; password?: string } = {};
    if (createForm.name.trim().length < 2) {
      next.name = "Name must be at least 2 characters.";
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(createForm.email.trim())) {
      next.email = "Enter a valid email address.";
    }
    const parsedPassword = passwordSchema.safeParse(createForm.password);
    if (!parsedPassword.success) {
      next.password = parsedPassword.error.issues[0]?.message ?? "Invalid password.";
    }
    setCreateErrors(next);
    if (Object.keys(next).length > 0) return;
    createMutation.mutate();
  };

  if (user && user.role !== "admin") {
    return <ErrorState message="This page is available to administrators only." />;
  }

  const operators = operatorsQuery.data?.data ?? [];
  const total = operatorsQuery.data?.total ?? 0;
  const limit = operatorsQuery.data?.limit ?? 10;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
            Facility Operator Management
          </h1>
          <p className="font-sans text-body-md text-on-surface-variant">
            {operatorsQuery.isLoading
              ? "Loading operators…"
              : operatorsQuery.isError
                ? "Operators unavailable"
                : `${total} operator account${total === 1 ? "" : "s"}`}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-full bg-deep-teal px-5 py-2.5 font-sans text-label-lg text-on-primary transition-colors hover:bg-primary"
        >
          <UserPlus className="h-4 w-4" aria-hidden="true" />
          Create Operator
        </button>
      </div>

      <div className="flex items-start gap-2 rounded-xl border border-mint-accent bg-soft-mint px-4 py-3">
        <span className="font-sans text-body-sm text-deep-teal">
          Operator accounts are created by ProCare Administrators only. Public operator registration
          is not available. Assign facilities from an operator&apos;s details page.
        </span>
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
          <span className="sr-only">Search operators</span>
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

      {operatorsQuery.isLoading ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-16 w-full rounded-xl" />
        </div>
      ) : operatorsQuery.isError ? (
        <ErrorState
          message={getApiErrorMessage(operatorsQuery.error)}
          onRetry={() => void operatorsQuery.refetch()}
        />
      ) : operators.length === 0 ? (
        <EmptyState
          title="No operators found"
          description="Try a different search term or status filter."
        />
      ) : (
        <>
          {/* Desktop table */}
          <section className="hidden overflow-hidden rounded-xl border border-outline bg-surface lg:block">
            <table className="w-full border-collapse text-left">
              <thead className="border-b border-outline bg-background">
                <tr>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Operator</th>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Email</th>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Registered</th>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Status</th>
                  <th className="px-5 py-3 text-right font-sans text-label-md text-on-surface-variant">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline">
                {operators.map((operator) => {
                  const accountStatus = resolveAccountStatus(operator);
                  const canToggle = canToggleAccountStatus(user?.id, operator);
                  return (
                    <tr key={operator.id}>
                      <td className="px-5 py-4 font-sans text-label-lg text-on-surface">
                        {operator.name}
                      </td>
                      <td className="px-5 py-4 font-sans text-body-sm text-on-surface-variant">
                        {operator.email}
                      </td>
                      <td className="px-5 py-4 font-sans text-body-sm tabular-nums text-on-surface">
                        {formatDhakaDateTime(operator.createdAt)}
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
                            href={`/dashboard/admin/operators/${operator.id}`}
                            className="whitespace-nowrap rounded-full bg-deep-teal px-4 py-1.5 font-sans text-label-md text-on-primary transition-colors hover:bg-primary"
                          >
                            Manage
                          </Link>
                          {canToggle ? (
                            <button
                              type="button"
                              onClick={() => setStatusTarget(operator)}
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
            {operators.map((operator) => {
              const accountStatus = resolveAccountStatus(operator);
              const canToggle = canToggleAccountStatus(user?.id, operator);
              return (
                <article
                  key={operator.id}
                  className="flex flex-col gap-2 rounded-xl border border-outline bg-surface p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-sans text-label-lg text-on-surface">{operator.name}</span>
                    <PatientStatusPill
                      label={accountStatus === "active" ? "Active" : "Suspended"}
                      tone={accountStatus === "active" ? "success" : "danger"}
                    />
                  </div>
                  <span className="break-all font-sans text-body-sm text-on-surface-variant">
                    {operator.email}
                  </span>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <Link
                      href={`/dashboard/admin/operators/${operator.id}`}
                      className="rounded-full bg-deep-teal px-4 py-1.5 font-sans text-label-md text-on-primary"
                    >
                      Manage
                    </Link>
                    {canToggle ? (
                      <button
                        type="button"
                        onClick={() => setStatusTarget(operator)}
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

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Operator Account</DialogTitle>
            <DialogDescription>
              The account is created with the operator role. Assign facilities from the operator
              details page after creation.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateSubmit} className="flex flex-col gap-4" noValidate>
            <FormField id="create-operator-name" label="Full Name" error={createErrors.name} required>
              <Input
                id="create-operator-name"
                value={createForm.name}
                onChange={(event) =>
                  setCreateForm((prev) => ({ ...prev, name: event.target.value }))
                }
                autoComplete="name"
                aria-invalid={Boolean(createErrors.name)}
              />
            </FormField>
            <FormField id="create-operator-email" label="Email" error={createErrors.email} required>
              <Input
                id="create-operator-email"
                type="email"
                value={createForm.email}
                onChange={(event) =>
                  setCreateForm((prev) => ({ ...prev, email: event.target.value }))
                }
                autoComplete="email"
                aria-invalid={Boolean(createErrors.email)}
              />
            </FormField>
            <FormField
              id="create-operator-password"
              label="Temporary Password"
              error={createErrors.password}
              hint="Min. 8 chars with uppercase & lowercase."
              required
            >
              <div className="relative">
                <Input
                  id="create-operator-password"
                  type={showPassword ? "text" : "password"}
                  value={createForm.password}
                  onChange={(event) =>
                    setCreateForm((prev) => ({ ...prev, password: event.target.value }))
                  }
                  autoComplete="new-password"
                  aria-invalid={Boolean(createErrors.password)}
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-on-surface-variant hover:bg-surface-container"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </FormField>
            <DialogFooter>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                disabled={createMutation.isPending}
                className="rounded-full border border-outline bg-surface px-4 py-2 font-sans text-label-md text-on-surface transition-colors hover:bg-surface-container disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={createMutation.isPending}
                className="inline-flex items-center gap-1.5 rounded-full bg-deep-teal px-5 py-2 font-sans text-label-md text-on-primary transition-colors hover:bg-primary disabled:cursor-not-allowed disabled:opacity-60"
              >
                {createMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <UserPlus className="h-4 w-4" aria-hidden="true" />
                )}
                {createMutation.isPending ? "Creating…" : "Create Operator"}
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
