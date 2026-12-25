"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { ArrowLeft, Info } from "lucide-react";

import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { FormField } from "@/components/ui/form-field";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { operatorFacilitiesApi } from "@/lib/api/facilities";
import { useAuth } from "@/lib/auth/session";

type FieldKey = "name" | "address" | "city" | "phone" | "email" | "website" | "description";

const FIELDS: Array<{
  key: FieldKey;
  label: string;
  type: "text" | "email" | "url" | "textarea";
  required?: boolean;
  hint?: string;
}> = [
  { key: "name", label: "Facility Name", type: "text", hint: "2–120 characters" },
  { key: "address", label: "Address", type: "text", hint: "5–300 characters" },
  { key: "city", label: "City", type: "text", hint: "2–80 characters" },
  { key: "phone", label: "Phone", type: "text", hint: "Up to 30 characters" },
  { key: "email", label: "Email", type: "email", hint: "Valid email address" },
  { key: "website", label: "Website", type: "url", hint: "Valid URL, up to 300 characters" },
  { key: "description", label: "Description", type: "textarea", hint: "Up to 1000 characters" },
];

/** Backend Zod schema-র সাথে মিলিয়ে client-side validation। */
function validateField(key: FieldKey, value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  switch (key) {
    case "name":
      return trimmed.length < 2 || trimmed.length > 120
        ? "Name must be 2–120 characters."
        : null;
    case "address":
      return trimmed.length < 5 || trimmed.length > 300
        ? "Address must be 5–300 characters."
        : null;
    case "city":
      return trimmed.length < 2 || trimmed.length > 80
        ? "City must be 2–80 characters."
        : null;
    case "phone":
      return trimmed.length > 30 ? "Phone must be 30 characters or fewer." : null;
    case "email":
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed) ? null : "Enter a valid email address.";
    case "website":
      try {
        const url = new URL(trimmed);
        if (url.protocol !== "http:" && url.protocol !== "https:") {
          return "Website must start with http:// or https://.";
        }
        return trimmed.length > 300 ? "Website must be 300 characters or fewer." : null;
      } catch {
        return "Enter a valid URL.";
      }
    case "description":
      return trimmed.length > 1000 ? "Description must be 1000 characters or fewer." : null;
  }
}

export default function OperatorNewChangeRequestPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [facilityId, setFacilityId] = useState("");
  const [values, setValues] = useState<Record<FieldKey, string>>({
    name: "",
    address: "",
    city: "",
    phone: "",
    email: "",
    website: "",
    description: "",
  });
  const [errors, setErrors] = useState<Partial<Record<FieldKey, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const facilitiesQuery = useQuery({
    queryKey: ["operator-facilities"],
    queryFn: () => operatorFacilitiesApi.list(),
    enabled: user?.role === "operator",
  });

  const facilities = useMemo(() => facilitiesQuery.data?.data ?? [], [facilitiesQuery.data]);
  const activeFacilityId = facilityId || facilities[0]?.id || "";

  const facilityQuery = useQuery({
    queryKey: ["operator-facility", activeFacilityId],
    queryFn: () => operatorFacilitiesApi.get(activeFacilityId),
    enabled: Boolean(activeFacilityId),
  });

  const facility = facilityQuery.data?.data;

  const proposedEntries = useMemo(
    () =>
      FIELDS.map((field) => ({
        ...field,
        proposed: values[field.key].trim(),
        current: facility ? String((facility as unknown as Record<string, unknown>)[field.key] ?? "") : "",
      })).filter((entry) => entry.proposed.length > 0),
    [values, facility],
  );

  const submitMutation = useMutation({
    mutationFn: () => {
      const payload: Record<string, string> = {};
      for (const entry of proposedEntries) payload[entry.key] = entry.proposed;
      return operatorFacilitiesApi.createChangeRequest(activeFacilityId, payload);
    },
    onSuccess: () => {
      toast.success("Change request submitted for admin review.");
      setConfirmOpen(false);
      void queryClient.invalidateQueries({ queryKey: ["operator-change-requests"] });
      void queryClient.invalidateQueries({
        queryKey: ["operator-facility-requests", activeFacilityId],
      });
      router.push("/dashboard/operator/change-requests");
    },
    onError: (error) => {
      const message = getApiErrorMessage(error);
      setFormError(message);
      setConfirmOpen(false);
      toast.error(message);
    },
  });

  if (user && user.role !== "operator") {
    return <ErrorState message="This page is available to facility operators only." />;
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors: Partial<Record<FieldKey, string>> = {};
    for (const field of FIELDS) {
      const error = validateField(field.key, values[field.key]);
      if (error) nextErrors[field.key] = error;
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      setFormError("Please fix the highlighted fields.");
      return;
    }
    if (proposedEntries.length === 0) {
      setFormError("Enter at least one proposed change.");
      return;
    }
    setFormError(null);
    setConfirmOpen(true);
  }

  if (facilitiesQuery.isLoading) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-24 w-full rounded-xl" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  if (facilitiesQuery.isError) {
    return (
      <ErrorState
        message={getApiErrorMessage(facilitiesQuery.error)}
        onRetry={() => void facilitiesQuery.refetch()}
      />
    );
  }

  if (facilities.length === 0) {
    return (
      <div className="flex flex-col gap-4">
        <Link
          href="/dashboard/operator/change-requests"
          className="inline-flex w-fit items-center gap-1.5 font-sans text-label-md text-deep-teal hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Change Requests
        </Link>
        <EmptyState
          title="No assigned facilities"
          description="You need an active facility assignment to submit a change request."
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <Link
          href="/dashboard/operator/change-requests"
          className="inline-flex w-fit items-center gap-1.5 font-sans text-label-md text-deep-teal hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Change Requests
        </Link>
        <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
          New Facility Change Request
        </h1>
        <p className="font-sans text-body-md text-on-surface-variant">
          Propose updates to your facility profile. An admin reviews every request before it takes
          effect.
        </p>
      </div>

      <div className="flex items-start gap-2 rounded-xl border border-mint-accent bg-soft-mint px-4 py-3">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-deep-teal" aria-hidden="true" />
        <span className="font-sans text-body-sm text-deep-teal">
          Leave a field blank to keep its current approved value. Only filled fields are submitted.
        </span>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
        <section className="flex flex-col gap-4 rounded-xl border border-outline bg-surface p-5">
          <label className="flex flex-col gap-1.5">
            <span className="font-sans text-label-lg text-on-surface">Facility</span>
            <select
              value={activeFacilityId}
              onChange={(event) => {
                setFacilityId(event.target.value);
                setValues({
                  name: "",
                  address: "",
                  city: "",
                  phone: "",
                  email: "",
                  website: "",
                  description: "",
                });
                setErrors({});
                setFormError(null);
              }}
              className="rounded-lg border border-outline bg-surface px-3 py-2 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
            >
              {facilities.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>

          {facilityQuery.isLoading ? (
            <Skeleton className="h-24 w-full rounded-lg" />
          ) : facilityQuery.isError ? (
            <ErrorState
              message={getApiErrorMessage(facilityQuery.error)}
              onRetry={() => void facilityQuery.refetch()}
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {FIELDS.map((field) => {
                const currentValue = facility
                  ? String((facility as unknown as Record<string, unknown>)[field.key] ?? "")
                  : "";
                const inputClass =
                  "rounded-lg border border-outline bg-surface px-3 py-2 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring";
                return (
                  <FormField
                    key={field.key}
                    id={`proposed-${field.key}`}
                    label={field.label}
                    error={errors[field.key]}
                    hint={field.hint}
                    className={field.type === "textarea" ? "sm:col-span-2" : undefined}
                  >
                    <div className="flex flex-col gap-1.5">
                      <span className="font-sans text-label-md text-on-surface-variant">
                        Current approved value: {currentValue || "—"}
                      </span>
                      {field.type === "textarea" ? (
                        <textarea
                          id={`proposed-${field.key}`}
                          rows={3}
                          value={values[field.key]}
                          onChange={(event) =>
                            setValues((current) => ({
                              ...current,
                              [field.key]: event.target.value,
                            }))
                          }
                          placeholder="Proposed new value"
                          className={inputClass}
                        />
                      ) : (
                        <input
                          id={`proposed-${field.key}`}
                          type={field.type}
                          value={values[field.key]}
                          onChange={(event) =>
                            setValues((current) => ({
                              ...current,
                              [field.key]: event.target.value,
                            }))
                          }
                          placeholder="Proposed new value"
                          className={inputClass}
                        />
                      )}
                    </div>
                  </FormField>
                );
              })}
            </div>
          )}
        </section>

        {proposedEntries.length > 0 ? (
          <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-5">
            <h2 className="font-display text-title-lg text-on-surface">Review Proposed Changes</h2>
            <div className="flex flex-col gap-2">
              {proposedEntries.map((entry) => (
                <div
                  key={entry.key}
                  className="flex flex-col gap-1 rounded-lg bg-background p-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                >
                  <span className="font-sans text-label-md text-on-surface-variant">
                    {entry.label}
                  </span>
                  <span className="font-sans text-body-sm text-on-surface">
                    <span className="text-on-surface-variant line-through">
                      {entry.current || "—"}
                    </span>{" "}
                    → <span className="font-semibold text-deep-teal">{entry.proposed}</span>
                  </span>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {formError ? (
          <div role="alert" className="rounded-lg border border-error/40 bg-surface px-3 py-2">
            <span className="font-sans text-body-sm text-error">{formError}</span>
          </div>
        ) : null}

        <div className="flex items-center justify-end gap-3">
          <Link
            href="/dashboard/operator/change-requests"
            className="rounded-full border border-outline px-5 py-2.5 font-sans text-label-lg text-on-surface transition-colors hover:bg-surface-container"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={submitMutation.isPending || proposedEntries.length === 0}
            className="rounded-full bg-deep-teal px-5 py-2.5 font-sans text-label-lg text-on-primary transition-colors hover:bg-primary disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitMutation.isPending ? "Submitting…" : "Submit for Approval"}
          </button>
        </div>
      </form>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Submit change request?"
        description={`This will send ${proposedEntries.length} proposed change${
          proposedEntries.length === 1 ? "" : "s"
        } for admin review. You cannot edit a request after submission.`}
        confirmLabel="Submit for Approval"
        isPending={submitMutation.isPending}
        onConfirm={() => submitMutation.mutate()}
      />
    </div>
  );
}
