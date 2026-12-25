"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { Plus, Search } from "lucide-react";

import { PatientStatusPill } from "@/components/patient/patient-ui";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { FormField } from "@/components/ui/form-field";
import { Pagination } from "@/components/ui/pagination";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { adminDepartmentsApi, type AdminDepartment } from "@/lib/api/admin";
import { adminFacilitiesApi } from "@/lib/api/facilities";
import { useAuth } from "@/lib/auth/session";
import { parseKeywordList } from "@/lib/admin";

type ActiveFilter = "all" | "active" | "inactive";

const FILTERS: Array<{ key: ActiveFilter; label: string }> = [
  { key: "all", label: "All" },
  { key: "active", label: "Active" },
  { key: "inactive", label: "Inactive" },
];

export default function AdminDepartmentsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<ActiveFilter>("all");
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AdminDepartment | null>(null);
  const [specialty, setSpecialty] = useState("");
  const [keywords, setKeywords] = useState("");
  const [active, setActive] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [toggleTarget, setToggleTarget] = useState<AdminDepartment | null>(null);

  const query = {
    page,
    limit: 10,
    ...(filter === "all" ? {} : { active: (filter === "active" ? "true" : "false") as "true" | "false" }),
  };

  const departmentsQuery = useQuery({
    queryKey: ["admin-departments", query],
    queryFn: () => adminDepartmentsApi.list(query),
    enabled: user?.role === "admin",
  });

  // Facility list — department-ভিত্তিক affiliated doctor count দেখানোর জন্য।
  const facilitiesQuery = useQuery({
    queryKey: ["admin-facilities-for-departments"],
    queryFn: () => adminFacilitiesApi.list({ limit: 50 }),
    enabled: user?.role === "admin",
    retry: false,
  });

  const saveMutation = useMutation({
    mutationFn: () => {
      const body = {
        specialty: specialty.trim(),
        conditionKeywords: parseKeywordList(keywords),
        active,
      };
      return editing
        ? adminDepartmentsApi.update(editing.id, body)
        : adminDepartmentsApi.create(body);
    },
    onSuccess: () => {
      toast.success(editing ? "Department updated." : "Department created.");
      setFormOpen(false);
      setEditing(null);
      setSpecialty("");
      setKeywords("");
      setActive(true);
      setFormError(null);
      void queryClient.invalidateQueries({ queryKey: ["admin-departments"] });
    },
    onError: (error) => {
      const message = getApiErrorMessage(error);
      setFormError(message);
      toast.error(message);
    },
  });

  const toggleMutation = useMutation({
    mutationFn: (department: AdminDepartment) =>
      adminDepartmentsApi.update(department.id, { active: !department.active }),
    onSuccess: () => {
      toast.success("Department status updated.");
      setToggleTarget(null);
      void queryClient.invalidateQueries({ queryKey: ["admin-departments"] });
    },
    onError: (error) => {
      setToggleTarget(null);
      toast.error(getApiErrorMessage(error));
    },
  });

  const departments = useMemo(
    () => departmentsQuery.data?.data ?? [],
    [departmentsQuery.data],
  );
  const total = departmentsQuery.data?.total ?? 0;
  const limit = departmentsQuery.data?.limit ?? 10;

  const facilityCountByDepartment = useMemo(() => {
    const counts = new Map<string, number>();
    for (const facility of facilitiesQuery.data?.data ?? []) {
      for (const departmentId of facility.departmentIds ?? []) {
        counts.set(departmentId, (counts.get(departmentId) ?? 0) + 1);
      }
    }
    return counts;
  }, [facilitiesQuery.data]);

  if (user && user.role !== "admin") {
    return <ErrorState message="This page is available to administrators only." />;
  }

  const visibleDepartments = departments.filter((department) =>
    search.trim()
      ? department.specialty.toLowerCase().includes(search.trim().toLowerCase())
      : true,
  );

  const openCreate = () => {
    setEditing(null);
    setSpecialty("");
    setKeywords("");
    setActive(true);
    setFormError(null);
    setFormOpen(true);
  };

  const openEdit = (department: AdminDepartment) => {
    setEditing(department);
    setSpecialty(department.specialty);
    setKeywords((department.conditionKeywords ?? []).join(", "));
    setActive(department.active);
    setFormError(null);
    setFormOpen(true);
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (specialty.trim().length < 2 || specialty.trim().length > 80) {
      setFormError("Specialty must be 2–80 characters.");
      return;
    }
    setFormError(null);
    saveMutation.mutate();
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
            Departments &amp; Specialties
          </h1>
          <p className="font-sans text-body-md text-on-surface-variant">
            {departmentsQuery.isLoading
              ? "Loading departments…"
              : departmentsQuery.isError
                ? "Departments unavailable"
                : `${total} department${total === 1 ? "" : "s"}`}
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 rounded-full bg-deep-teal px-5 py-2.5 font-sans text-label-lg text-on-primary transition-colors hover:bg-primary"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add Department
        </button>
      </div>

      <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-1 overflow-x-auto" role="tablist" aria-label="Filter by department status">
          {FILTERS.map((item) => {
            const isActive = filter === item.key;
            return (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => {
                  setFilter(item.key);
                  setPage(1);
                }}
                className={`shrink-0 rounded-full px-4 py-1.5 font-sans text-label-md transition-colors ${
                  isActive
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
          <span className="sr-only">Search departments</span>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-on-surface-variant"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search specialty..."
            className="w-full rounded-full border border-outline bg-background py-1.5 pl-9 pr-4 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </label>
      </section>

      {formOpen ? (
        <section className="flex flex-col gap-4 rounded-xl border border-outline bg-surface p-5">
          <h2 className="font-display text-title-lg text-on-surface">
            {editing ? `Edit ${editing.specialty}` : "Add Department"}
          </h2>
          <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField id="department-specialty" label="Specialty Name" required>
                <input
                  id="department-specialty"
                  type="text"
                  value={specialty}
                  onChange={(event) => setSpecialty(event.target.value)}
                  className="rounded-lg border border-outline bg-surface px-3 py-2 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </FormField>
              <FormField
                id="department-keywords"
                label="Condition Keywords"
                hint="Comma-separated, e.g. heart, cardiac"
              >
                <input
                  id="department-keywords"
                  type="text"
                  value={keywords}
                  onChange={(event) => setKeywords(event.target.value)}
                  className="rounded-lg border border-outline bg-surface px-3 py-2 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </FormField>
            </div>
            <label className="flex items-center gap-2 font-sans text-body-sm text-on-surface">
              <input
                type="checkbox"
                checked={active}
                onChange={(event) => setActive(event.target.checked)}
                className="h-4 w-4 rounded border-outline"
              />
              Active (available for facility assignment)
            </label>
            {formError ? (
              <div role="alert" className="rounded-lg border border-error/40 bg-surface px-3 py-2">
                <span className="font-sans text-body-sm text-error">{formError}</span>
              </div>
            ) : null}
            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setFormOpen(false);
                  setEditing(null);
                  setFormError(null);
                }}
                className="rounded-full border border-outline px-5 py-2.5 font-sans text-label-lg text-on-surface transition-colors hover:bg-surface-container"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saveMutation.isPending}
                className="rounded-full bg-deep-teal px-5 py-2.5 font-sans text-label-lg text-on-primary transition-colors hover:bg-primary disabled:cursor-not-allowed disabled:opacity-60"
              >
                {saveMutation.isPending ? "Saving…" : editing ? "Save Changes" : "Create Department"}
              </button>
            </div>
          </form>
        </section>
      ) : null}

      {departmentsQuery.isLoading ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-20 w-full rounded-xl" />
          <Skeleton className="h-20 w-full rounded-xl" />
        </div>
      ) : departmentsQuery.isError ? (
        <ErrorState
          message={getApiErrorMessage(departmentsQuery.error)}
          onRetry={() => void departmentsQuery.refetch()}
        />
      ) : visibleDepartments.length === 0 ? (
        <EmptyState
          title="No departments found"
          description="Try a different search term or filter, or add a department."
        />
      ) : (
        <>
          <div className="flex flex-col gap-3">
            {visibleDepartments.map((department) => (
              <article
                key={department.id}
                className="flex flex-col gap-2 rounded-xl border border-outline bg-surface p-4 sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="flex min-w-0 flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-title-md text-on-surface">
                      {department.specialty}
                    </h2>
                    <PatientStatusPill
                      label={department.active ? "Active" : "Inactive"}
                      tone={department.active ? "success" : "muted"}
                    />
                  </div>
                  {department.conditionKeywords.length > 0 ? (
                    <span className="font-sans text-body-sm text-on-surface-variant">
                      {department.conditionKeywords.join(", ")}
                    </span>
                  ) : null}
                  <span className="font-sans text-body-sm tabular-nums text-on-surface-variant">
                    {facilityCountByDepartment.get(department.id) ?? 0} linked facilit
                    {(facilityCountByDepartment.get(department.id) ?? 0) === 1 ? "y" : "ies"}
                  </span>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEdit(department)}
                    className="rounded-full border border-outline px-4 py-1.5 font-sans text-label-md text-on-surface transition-colors hover:bg-surface-container"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setToggleTarget(department)}
                    className={`rounded-full border px-4 py-1.5 font-sans text-label-md transition-colors ${
                      department.active
                        ? "border-error/40 text-error hover:bg-surface-container"
                        : "border-outline text-on-surface hover:bg-surface-container"
                    }`}
                  >
                    {department.active ? "Deactivate" : "Activate"}
                  </button>
                </div>
              </article>
            ))}
          </div>

          <Pagination page={page} limit={limit} total={total} onPageChange={setPage} />
        </>
      )}

      <ConfirmDialog
        open={Boolean(toggleTarget)}
        onOpenChange={(open) => {
          if (!open) setToggleTarget(null);
        }}
        title={toggleTarget?.active ? "Deactivate department" : "Activate department"}
        description={
          toggleTarget?.active
            ? `${toggleTarget.specialty} will no longer be assignable to facilities. Existing facility links are preserved.`
            : `${toggleTarget?.specialty ?? "Department"} will become available for facility assignment.`
        }
        confirmLabel={toggleTarget?.active ? "Deactivate" : "Activate"}
        destructive={Boolean(toggleTarget?.active)}
        isPending={toggleMutation.isPending}
        onConfirm={() => {
          if (toggleTarget) toggleMutation.mutate(toggleTarget);
        }}
      />
    </div>
  );
}
