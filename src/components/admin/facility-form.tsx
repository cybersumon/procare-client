"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { ArrowLeft, Info } from "lucide-react";

import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { FormField } from "@/components/ui/form-field";
import { ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { adminDepartmentsApi } from "@/lib/api/admin";
import { adminFacilitiesApi } from "@/lib/api/facilities";
import type { Facility, FacilityType } from "@/lib/api/types";
import { useAuth } from "@/lib/auth/session";

interface FacilityFormValues {
  name: string;
  type: FacilityType;
  description: string;
  address: string;
  city: string;
  phone: string;
  email: string;
  website: string;
  logoUrl: string;
  imageUrl: string;
  departmentIds: string[];
}

const EMPTY_VALUES: FacilityFormValues = {
  name: "",
  type: "clinic",
  description: "",
  address: "",
  city: "",
  phone: "",
  email: "",
  website: "",
  logoUrl: "",
  imageUrl: "",
  departmentIds: [],
};

function valuesFromFacility(facility: Facility): FacilityFormValues {
  return {
    name: facility.name,
    type: facility.type,
    description: facility.description ?? "",
    address: facility.address,
    city: facility.city,
    phone: facility.phone ?? "",
    email: facility.email ?? "",
    website: facility.website ?? "",
    logoUrl: facility.logoUrl ?? "",
    imageUrl: facility.imageUrl ?? "",
    departmentIds: facility.departmentIds ?? [],
  };
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

/** Backend createFacilitySchema / updateFacilitySchema অনুযায়ী validation। */
function validate(values: FacilityFormValues, mode: "create" | "edit"): Record<string, string> {
  const errors: Record<string, string> = {};
  if (mode === "create") {
    if (values.name.trim().length < 2 || values.name.trim().length > 120) {
      errors.name = "Name must be 2–120 characters.";
    }
  }
  if (values.address.trim().length < 5 || values.address.trim().length > 300) {
    errors.address = "Address must be 5–300 characters.";
  }
  if (values.city.trim().length < 2 || values.city.trim().length > 80) {
    errors.city = "City must be 2–80 characters.";
  }
  if (values.phone.trim().length > 30) errors.phone = "Phone must be 30 characters or fewer.";
  if (values.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) {
    errors.email = "Enter a valid email address.";
  }
  if (values.website.trim() && (!isHttpUrl(values.website.trim()) || values.website.trim().length > 300)) {
    errors.website = "Enter a valid http(s) URL (max 300 characters).";
  }
  if (values.logoUrl.trim() && (!isHttpUrl(values.logoUrl.trim()) || values.logoUrl.trim().length > 500)) {
    errors.logoUrl = "Enter a valid http(s) URL (max 500 characters).";
  }
  if (values.imageUrl.trim() && (!isHttpUrl(values.imageUrl.trim()) || values.imageUrl.trim().length > 500)) {
    errors.imageUrl = "Enter a valid http(s) URL (max 500 characters).";
  }
  if (values.description.trim().length > 1000) {
    errors.description = "Description must be 1000 characters or fewer.";
  }
  return errors;
}

/**
 * Shared create/edit facility form।
 * Edit mode-এ name ও type backend schema-তে অনুমোদিত নয়, তাই read-only রাখি।
 */
export function AdminFacilityForm({
  mode,
  facilityId,
}: {
  mode: "create" | "edit";
  facilityId?: string;
}) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<Partial<FacilityFormValues>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const facilityQuery = useQuery({
    queryKey: ["admin-facility", facilityId],
    queryFn: () => adminFacilitiesApi.list({ limit: 50 }).then((res) => res.data.find((f) => f.id === facilityId) ?? null),
    enabled: mode === "edit" && Boolean(facilityId) && user?.role === "admin",
    retry: false,
  });

  const departmentsQuery = useQuery({
    queryKey: ["admin-departments", "all"],
    queryFn: () => adminDepartmentsApi.list({ limit: 50 }),
    enabled: user?.role === "admin",
    retry: false,
  });

  const facility = facilityQuery.data ?? null;

  const values = useMemo<FacilityFormValues>(() => {
    const base = mode === "edit" && facility ? valuesFromFacility(facility) : EMPTY_VALUES;
    return { ...base, ...draft };
  }, [mode, facility, draft]);

  const departments = useMemo(
    () => departmentsQuery.data?.data ?? [],
    [departmentsQuery.data],
  );

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload: Record<string, unknown> = {
        address: values.address.trim(),
        city: values.city.trim(),
        departmentIds: values.departmentIds,
      };
      if (values.description.trim()) payload.description = values.description.trim();
      if (values.phone.trim()) payload.phone = values.phone.trim();
      if (values.email.trim()) payload.email = values.email.trim();
      if (values.website.trim()) payload.website = values.website.trim();
      if (values.logoUrl.trim()) payload.logoUrl = values.logoUrl.trim();
      if (values.imageUrl.trim()) payload.imageUrl = values.imageUrl.trim();

      if (mode === "create") {
        payload.name = values.name.trim();
        payload.type = values.type;
        return adminFacilitiesApi.create(payload);
      }
      return adminFacilitiesApi.update(facilityId as string, payload);
    },
    onSuccess: () => {
      toast.success(mode === "create" ? "Facility created." : "Facility updated.");
      setConfirmOpen(false);
      setFormError(null);
      void queryClient.invalidateQueries({ queryKey: ["admin-facilities"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-facility", facilityId] });
      void queryClient.invalidateQueries({ queryKey: ["admin-count"] });
    },
    onError: (error) => {
      const message = getApiErrorMessage(error);
      setFormError(message);
      setConfirmOpen(false);
      toast.error(message);
    },
  });

  if (user && user.role !== "admin") {
    return <ErrorState message="This page is available to administrators only." />;
  }

  if (mode === "edit" && facilityQuery.isLoading) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-24 w-full rounded-xl" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  if (mode === "edit" && (facilityQuery.isError || !facility)) {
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

  const setField = <K extends keyof FacilityFormValues>(key: K, value: FacilityFormValues[K]) => {
    setDraft((current) => ({ ...current, [key]: value }));
  };

  const toggleDepartment = (id: string) => {
    setDraft((current) => {
      const existing = current.departmentIds ?? values.departmentIds;
      const next = existing.includes(id)
        ? existing.filter((item) => item !== id)
        : [...existing, id];
      return { ...current, departmentIds: next };
    });
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextErrors = validate(values, mode);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      setFormError("Please fix the highlighted fields.");
      return;
    }
    setFormError(null);
    setConfirmOpen(true);
  };

  const inputClass =
    "rounded-lg border border-outline bg-surface px-3 py-2 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring disabled:bg-surface-container disabled:text-on-surface-variant";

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
        <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
          {mode === "create" ? "Create Healthcare Facility" : "Edit Healthcare Facility"}
        </h1>
        <p className="font-sans text-body-md text-on-surface-variant">
          {mode === "create"
            ? "Register a new facility in the ProCare registry."
            : "Update facility contact, location and department information."}
        </p>
      </div>

      {mode === "edit" ? (
        <div className="flex items-start gap-2 rounded-xl border border-mint-accent bg-soft-mint px-4 py-3">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-deep-teal" aria-hidden="true" />
          <span className="font-sans text-body-sm text-deep-teal">
            Facility name and type cannot be changed after creation. Status is managed from the
            facility details page.
          </span>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
        <section className="flex flex-col gap-4 rounded-xl border border-outline bg-surface p-5">
          <h2 className="font-display text-title-lg text-on-surface">Core Facility Details</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField id="facility-name" label="Facility Name" error={errors.name} required={mode === "create"}>
              <input
                id="facility-name"
                type="text"
                value={values.name}
                onChange={(event) => setField("name", event.target.value)}
                disabled={mode === "edit"}
                className={inputClass}
              />
            </FormField>
            <FormField id="facility-type" label="Facility Type" required={mode === "create"}>
              <select
                id="facility-type"
                value={values.type}
                onChange={(event) => setField("type", event.target.value as FacilityType)}
                disabled={mode === "edit"}
                className={inputClass}
              >
                <option value="hospital">Hospital</option>
                <option value="clinic">Clinic</option>
                <option value="diagnostic_center">Diagnostic Center</option>
              </select>
            </FormField>
            <FormField id="facility-city" label="City" error={errors.city} required>
              <input
                id="facility-city"
                type="text"
                value={values.city}
                onChange={(event) => setField("city", event.target.value)}
                className={inputClass}
              />
            </FormField>
            <FormField id="facility-phone" label="Primary Phone" error={errors.phone}>
              <input
                id="facility-phone"
                type="tel"
                value={values.phone}
                onChange={(event) => setField("phone", event.target.value)}
                className={inputClass}
              />
            </FormField>
            <FormField
              id="facility-address"
              label="Street Address"
              error={errors.address}
              required
              className="sm:col-span-2"
            >
              <input
                id="facility-address"
                type="text"
                value={values.address}
                onChange={(event) => setField("address", event.target.value)}
                className={inputClass}
              />
            </FormField>
            <FormField id="facility-email" label="Email" error={errors.email}>
              <input
                id="facility-email"
                type="email"
                value={values.email}
                onChange={(event) => setField("email", event.target.value)}
                className={inputClass}
              />
            </FormField>
            <FormField id="facility-website" label="Website" error={errors.website}>
              <input
                id="facility-website"
                type="url"
                value={values.website}
                onChange={(event) => setField("website", event.target.value)}
                placeholder="https://"
                className={inputClass}
              />
            </FormField>
            <FormField
              id="facility-description"
              label="About & Clinical Scope"
              error={errors.description}
              hint="Up to 1000 characters"
              className="sm:col-span-2"
            >
              <textarea
                id="facility-description"
                rows={4}
                value={values.description}
                onChange={(event) => setField("description", event.target.value)}
                className={inputClass}
              />
            </FormField>
          </div>
        </section>

        <section className="flex flex-col gap-4 rounded-xl border border-outline bg-surface p-5">
          <h2 className="font-display text-title-lg text-on-surface">Media</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField id="facility-logo" label="Logo URL" error={errors.logoUrl} hint="ImgBB-hosted image URL">
              <input
                id="facility-logo"
                type="url"
                value={values.logoUrl}
                onChange={(event) => setField("logoUrl", event.target.value)}
                placeholder="https://i.ibb.co/..."
                className={inputClass}
              />
            </FormField>
            <FormField id="facility-image" label="Exterior Image URL" error={errors.imageUrl} hint="ImgBB-hosted image URL">
              <input
                id="facility-image"
                type="url"
                value={values.imageUrl}
                onChange={(event) => setField("imageUrl", event.target.value)}
                placeholder="https://i.ibb.co/..."
                className={inputClass}
              />
            </FormField>
          </div>
          <p className="font-sans text-body-sm text-on-surface-variant">
            Image uploads are not available for facilities. Paste an existing ImgBB image URL.
          </p>
        </section>

        <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-5">
          <h2 className="font-display text-title-lg text-on-surface">Departments</h2>
          {departmentsQuery.isLoading ? (
            <Skeleton className="h-20 w-full rounded-lg" />
          ) : departmentsQuery.isError ? (
            <p className="font-sans text-body-sm text-on-surface-variant">
              {getApiErrorMessage(departmentsQuery.error)}
            </p>
          ) : departments.length === 0 ? (
            <p className="font-sans text-body-sm text-on-surface-variant">
              No departments available. Create departments first.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {departments.map((department) => {
                const selected = values.departmentIds.includes(department.id);
                return (
                  <button
                    key={department.id}
                    type="button"
                    onClick={() => toggleDepartment(department.id)}
                    aria-pressed={selected}
                    className={`rounded-full border px-4 py-1.5 font-sans text-label-md transition-colors ${
                      selected
                        ? "border-deep-teal bg-soft-mint text-deep-teal"
                        : "border-outline text-on-surface-variant hover:bg-surface-container"
                    }`}
                  >
                    {department.specialty}
                    {department.active ? "" : " (inactive)"}
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {formError ? (
          <div role="alert" className="rounded-lg border border-error/40 bg-surface px-3 py-2">
            <span className="font-sans text-body-sm text-error">{formError}</span>
          </div>
        ) : null}

        <div className="flex items-center justify-end gap-3">
          <Link
            href="/dashboard/admin/facilities"
            className="rounded-full border border-outline px-5 py-2.5 font-sans text-label-lg text-on-surface transition-colors hover:bg-surface-container"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={saveMutation.isPending}
            className="rounded-full bg-deep-teal px-5 py-2.5 font-sans text-label-lg text-on-primary transition-colors hover:bg-primary disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saveMutation.isPending ? "Saving…" : "Save Facility"}
          </button>
        </div>
      </form>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={mode === "create" ? "Create facility?" : "Save facility changes?"}
        description={
          mode === "create"
            ? `${values.name.trim()} will be added to the ProCare registry as an active facility.`
            : `Changes to ${facility?.name ?? "this facility"} will be applied immediately.`
        }
        confirmLabel={mode === "create" ? "Create Facility" : "Save Changes"}
        isPending={saveMutation.isPending}
        onConfirm={() => saveMutation.mutate()}
      />
    </div>
  );
}
