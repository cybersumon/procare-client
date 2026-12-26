"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { ArrowLeft, Building2, Clock, Info, MapPin, Phone, Stethoscope } from "lucide-react";

import { FormField } from "@/components/ui/form-field";
import { OperatorDiagnosticManager } from "@/components/clinical/operator-diagnostic-manager";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { operatorFacilitiesApi } from "@/lib/api/facilities";
import { operatorApi } from "@/lib/api/operator";
import { useAuth } from "@/lib/auth/session";
import { formatDhakaDateTime } from "@/lib/booking";
import { formatMonthLabel } from "@/lib/doctor";
import { getFacilityTypeLabel, isOptimizableImage } from "@/lib/media";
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

export default function OperatorFacilityManagementPage() {
  const params = useParams<{ facilityId: string }>();
  const facilityId = params.facilityId;
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [changes, setChanges] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  // Tab — existing page-এ diagnostic service management যোগ করি (নতুন page নয়)।
  const [tab, setTab] = useState<"profile" | "diagnostics">("profile");

  const facilityQuery = useQuery({
    queryKey: ["operator-facility", facilityId],
    queryFn: () => operatorFacilitiesApi.get(facilityId),
    enabled: Boolean(facilityId) && user?.role === "operator",
  });

  const analyticsQuery = useQuery({
    queryKey: ["operator-facility-analytics", facilityId],
    queryFn: () => operatorFacilitiesApi.analytics(facilityId),
    enabled: Boolean(facilityId) && user?.role === "operator",
    retry: false,
  });

  const profileQuery = useQuery({
    queryKey: ["operator-facility-profile", facilityId],
    queryFn: () => operatorApi.facilityProfile(facilityId),
    enabled: Boolean(facilityId) && user?.role === "operator",
    retry: false,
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
      setFormError(null);
      void queryClient.invalidateQueries({ queryKey: ["operator-facility-requests", facilityId] });
    },
    onError: (error) => {
      const message = getApiErrorMessage(error);
      setFormError(message);
      toast.error(message);
    },
  });

  const facility = facilityQuery.data?.data;
  const analytics = analyticsQuery.data?.data;
  const profile = profileQuery.data?.data;
  const requests = useMemo(() => requestsQuery.data?.data ?? [], [requestsQuery.data]);
  const pendingRequests = requests.filter((item) => item.status === "pending");
  const hasChanges = Object.values(changes).some((value) => value.trim().length > 0);
  const monthly = analytics?.monthly ?? [];
  const maxMonthly = Math.max(1, ...monthly.map((row) => row.total));

  if (user && user.role !== "operator") {
    return <ErrorState message="This page is available to facility operators only." />;
  }

  if (facilityQuery.isLoading) {
    return (
      <div className="flex flex-col gap-6">
        <Skeleton className="h-56 w-full rounded-2xl" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Skeleton className="h-64 rounded-2xl lg:col-span-8" />
          <Skeleton className="h-64 rounded-2xl lg:col-span-4" />
        </div>
      </div>
    );
  }

  if (facilityQuery.isError || !facility) {
    return (
      <div className="flex flex-col gap-4">
        <Link
          href="/dashboard/operator/facilities"
          className="inline-flex w-fit items-center gap-1.5 font-sans text-label-md text-deep-teal hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to My Facilities
        </Link>
        <ErrorState
          message={getApiErrorMessage(facilityQuery.error)}
          onRetry={() => void facilityQuery.refetch()}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <Link
          href="/dashboard/operator/facilities"
          className="inline-flex w-fit items-center gap-1.5 font-sans text-label-md text-deep-teal hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to My Facilities
        </Link>
        <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
          Facility Management
        </h1>
      </div>

      {/* Tab switch — profile vs diagnostic services */}
      <div
        role="tablist"
        aria-label="Facility management sections"
        className="flex w-fit items-center gap-1 rounded-full border border-outline bg-surface p-1"
      >
        {(
          [
            { key: "profile", label: "Profile & Change Requests" },
            { key: "diagnostics", label: "Diagnostic Services" },
          ] as const
        ).map((item) => {
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.key)}
              className={`rounded-full px-4 py-2 font-sans text-label-md transition-colors ${
                active
                  ? "bg-deep-teal text-on-primary"
                  : "text-on-surface-variant hover:text-on-surface"
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {tab === "diagnostics" ? (
        <OperatorDiagnosticManager facilityId={facilityId} />
      ) : (
        <>

      {/* Pending change request banner */}
      {pendingRequests.length > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-mint-accent bg-soft-mint px-4 py-3">
          <span className="flex items-center gap-2 font-sans text-body-sm text-deep-teal">
            <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
            {pendingRequests.length} pending change request
            {pendingRequests.length === 1 ? "" : "s"} awaiting administrator approval. Approved
            public values remain live below.
          </span>
          <span className="shrink-0 font-sans text-label-md text-deep-teal underline">
            {pendingRequests.length} pending
          </span>
        </div>
      ) : null}

      <section className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left: approved public profile (read-only) */}
        <div className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-outline bg-surface lg:col-span-8">
          {isOptimizableImage(facility.imageUrl) ? (
            <span className="relative h-40 w-full lg:h-56">
              <Image
                src={facility.imageUrl as string}
                alt={facility.name}
                fill
                sizes="(max-width: 1024px) 100vw, 66vw"
                className="object-cover"
              />
            </span>
          ) : (
            <span className="flex h-40 w-full items-center justify-center bg-surface-container text-deep-teal lg:h-56">
              <Building2 className="h-12 w-12" aria-hidden="true" />
            </span>
          )}

          <div className="flex flex-col gap-4 p-5 lg:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex min-w-0 flex-col">
                <span className="font-sans text-label-md text-deep-teal">
                  {getFacilityTypeLabel(facility.type)} • Approved Public Profile
                </span>
                <h2 className="font-display text-headline-md text-on-surface">{facility.name}</h2>
                <p className="flex items-center gap-1.5 font-sans text-body-sm text-on-surface-variant">
                  <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {facility.address}, {facility.city}
                </p>
              </div>
              <span className="shrink-0 rounded-full border border-mint-accent bg-soft-mint px-3 py-1 font-sans text-label-md text-deep-teal">
                {facility.status === "active" ? "Active" : "Suspended"}
              </span>
            </div>

            {facility.description ? (
              <p className="font-sans text-body-sm text-on-surface">{facility.description}</p>
            ) : null}

            <div className="grid grid-cols-1 gap-4 rounded-xl border border-outline bg-background p-4 sm:grid-cols-2">
              <div>
                <span className="font-sans text-body-sm text-on-surface-variant">
                  Public Contact
                </span>
                <p className="flex items-center gap-1.5 font-sans text-label-lg tabular-nums text-on-surface">
                  <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {facility.phone ?? "Not provided"}
                </p>
              </div>
              <div>
                <span className="font-sans text-body-sm text-on-surface-variant">
                  Public Email
                </span>
                <p className="break-all font-sans text-label-lg text-on-surface">
                  {facility.email ?? "Not provided"}
                </p>
              </div>
              <div>
                <span className="font-sans text-body-sm text-on-surface-variant">Website</span>
                <p className="break-all font-sans text-label-lg text-on-surface">
                  {facility.website ?? "Not provided"}
                </p>
              </div>
              <div>
                <span className="font-sans text-body-sm text-on-surface-variant">Facility ID</span>
                <p className="break-all font-sans text-label-lg tabular-nums text-on-surface">
                  {facility.id}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-outline pt-4">
              <span className="font-sans text-body-sm text-on-surface-variant">
                Protected fields require administrator approval via Change Request.
              </span>
              <Link
                href="#request-change"
                className="rounded-full bg-deep-teal px-4 py-2 font-sans text-label-md text-on-primary transition-colors hover:bg-primary"
              >
                Request Profile Update
              </Link>
            </div>
          </div>
        </div>

        {/* Right: departments & doctors summary */}
        <aside className="flex min-w-0 flex-col gap-6 lg:col-span-4">
          <div className="flex flex-col gap-3 rounded-2xl border border-outline bg-surface p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-title-md text-on-surface">
                Departments ({profile?.departments.length ?? 0})
              </h2>
              <Link
                href="/dashboard/operator/departments"
                className="font-sans text-label-md text-deep-teal hover:underline"
              >
                View All
              </Link>
            </div>
            {profileQuery.isLoading ? (
              <Skeleton className="h-16 w-full" />
            ) : profileQuery.isError ? (
              <p className="font-sans text-body-sm text-on-surface-variant">
                {getApiErrorMessage(profileQuery.error)}
              </p>
            ) : (profile?.departments.length ?? 0) === 0 ? (
              <p className="font-sans text-body-sm text-on-surface-variant">
                No departments assigned.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {profile?.departments.map((department) => (
                  <span
                    key={department.id}
                    className="rounded-full border border-outline bg-background px-2.5 py-1 font-sans text-body-sm text-on-surface"
                  >
                    {department.specialty}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-col gap-3 rounded-2xl border border-outline bg-surface p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-title-md text-on-surface">
                Affiliated Doctors ({profile?.doctors.length ?? 0})
              </h2>
              <Link
                href="/dashboard/operator/doctors"
                className="font-sans text-label-md text-deep-teal hover:underline"
              >
                View All
              </Link>
            </div>
            {profileQuery.isLoading ? (
              <Skeleton className="h-16 w-full" />
            ) : (profile?.doctors.length ?? 0) === 0 ? (
              <p className="font-sans text-body-sm text-on-surface-variant">
                No affiliated doctors.
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                {profile?.doctors.slice(0, 4).map((doctor) => (
                  <Link
                    key={doctor.id}
                    href={`/dashboard/operator/doctors/${doctor.id}`}
                    className="flex items-center justify-between gap-2 rounded-lg border border-outline bg-background p-3 transition-colors hover:bg-surface-container"
                  >
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate font-sans text-label-lg text-on-surface">
                        {doctor.name}
                      </span>
                      <span className="truncate font-sans text-body-sm text-on-surface-variant">
                        {doctor.specialty}
                      </span>
                    </span>
                    <Stethoscope className="h-4 w-4 shrink-0 text-deep-teal" aria-hidden="true" />
                  </Link>
                ))}
              </div>
            )}
          </div>
        </aside>
      </section>

      {/* Analytics */}
      <section className="flex flex-col gap-4 rounded-2xl border border-outline bg-surface p-5">
        <h2 className="font-display text-title-md text-on-surface">Facility Analytics</h2>
        {analyticsQuery.isLoading ? (
          <Skeleton className="h-24 w-full" />
        ) : analyticsQuery.isError ? (
          <p className="font-sans text-body-sm text-on-surface-variant">
            {getApiErrorMessage(analyticsQuery.error)}
          </p>
        ) : analytics ? (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="flex flex-col gap-1 rounded-lg bg-background p-4">
                <span className="font-sans text-body-sm text-on-surface-variant">
                  Total Appointments
                </span>
                <span className="font-display text-title-md tabular-nums text-on-surface">
                  {analytics.totalAppointments}
                </span>
              </div>
              <div className="flex flex-col gap-1 rounded-lg bg-background p-4">
                <span className="font-sans text-body-sm text-on-surface-variant">
                  Verified Revenue
                </span>
                <span className="font-display text-title-md tabular-nums text-deep-teal">
                  {formatCurrency(analytics.revenue, analytics.currency)}
                </span>
              </div>
              <div className="flex flex-col gap-1 rounded-lg bg-background p-4">
                <span className="font-sans text-body-sm text-on-surface-variant">
                  Paid Appointments
                </span>
                <span className="font-display text-title-md tabular-nums text-on-surface">
                  {analytics.paidAppointmentCount}
                </span>
              </div>
            </div>

            {monthly.length > 0 ? (
              <div className="flex flex-col gap-2">
                <span className="font-sans text-label-md text-on-surface-variant">
                  Monthly appointment volume
                </span>
                <div className="flex items-end gap-3 overflow-x-auto pb-2">
                  {monthly.map((row) => {
                    const heightPercent = Math.round((row.total / maxMonthly) * 100);
                    return (
                      <div
                        key={row.month}
                        className="flex min-w-12 flex-1 flex-col items-center gap-1.5"
                      >
                        <span className="font-sans text-label-md tabular-nums text-on-surface">
                          {row.total}
                        </span>
                        <div className="flex h-28 w-full items-end">
                          <div
                            className="w-full rounded-t-lg bg-deep-teal"
                            style={{ height: `${Math.max(4, heightPercent)}%` }}
                            role="img"
                            aria-label={`${row.month}: ${row.total} appointments`}
                          />
                        </div>
                        <span className="font-sans text-label-sm tabular-nums text-on-surface-variant">
                          {row.month.slice(5)}
                        </span>
                      </div>
                    );
                  })}
                </div>
                <span className="font-sans text-body-sm text-on-surface-variant">
                  {formatMonthLabel(`${monthly[0].month}-01`)} –{" "}
                  {formatMonthLabel(`${monthly[monthly.length - 1].month}-01`)}
                </span>
              </div>
            ) : null}
          </>
        ) : null}
      </section>

      {/* Change request form */}
      <section
        id="request-change"
        className="flex flex-col gap-4 rounded-2xl border border-outline bg-surface p-5"
      >
        <div className="flex flex-col gap-1">
          <h2 className="font-display text-title-md text-on-surface">Request a Profile Change</h2>
          <p className="font-sans text-body-sm text-on-surface-variant">
            Changes are reviewed by an admin. Leave fields blank to keep them unchanged. Operators
            cannot directly modify admin-controlled facility information.
          </p>
        </div>

        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (!hasChanges) {
              setFormError("Enter at least one proposed change.");
              return;
            }
            setFormError(null);
            submitMutation.mutate();
          }}
          className="flex flex-col gap-4"
          noValidate
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {EDITABLE_FIELDS.map((field) => (
              <FormField key={field.key} id={`change-${field.key}`} label={field.label}>
                <input
                  id={`change-${field.key}`}
                  type="text"
                  value={changes[field.key] ?? ""}
                  onChange={(event) =>
                    setChanges((current) => ({ ...current, [field.key]: event.target.value }))
                  }
                  placeholder={`Current: ${
                    (facility as unknown as Record<string, unknown>)[field.key] ?? "—"
                  }`}
                  className="rounded-lg border border-outline bg-surface px-3 py-2 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </FormField>
            ))}
          </div>

          {formError ? (
            <div role="alert" className="rounded-lg border border-error/40 bg-surface px-3 py-2">
              <span className="font-sans text-body-sm text-error">{formError}</span>
            </div>
          ) : null}

          <div className="flex items-center justify-end">
            <button
              type="submit"
              disabled={!hasChanges || submitMutation.isPending}
              className="rounded-full bg-deep-teal px-5 py-2.5 font-sans text-label-lg text-on-primary transition-colors hover:bg-primary disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitMutation.isPending ? "Submitting…" : "Submit Change Request"}
            </button>
          </div>
        </form>
      </section>

      {/* Change request history */}
      <section className="flex flex-col gap-3 rounded-2xl border border-outline bg-surface p-5">
        <h2 className="font-display text-title-md text-on-surface">My Change Requests</h2>
        {requestsQuery.isLoading ? (
          <Skeleton className="h-24 w-full" />
        ) : requestsQuery.isError ? (
          <ErrorState
            message={getApiErrorMessage(requestsQuery.error)}
            onRetry={() => void requestsQuery.refetch()}
          />
        ) : requests.length === 0 ? (
          <EmptyState
            title="No change requests yet"
            description="Submitted change requests will appear here for admin review."
          />
        ) : (
          <div className="flex flex-col gap-2">
            {requests.map((request) => (
              <div
                key={request.id}
                className="flex flex-col gap-1.5 rounded-lg border border-outline bg-background p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-sans text-label-md tabular-nums text-on-surface-variant">
                    {formatDhakaDateTime(request.createdAt)}
                  </span>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 font-sans text-label-md ${
                      request.status === "pending"
                        ? "border-outline bg-surface text-on-surface-variant"
                        : request.status === "approved"
                          ? "border-mint-accent bg-soft-mint text-deep-teal"
                          : "border-error/40 bg-surface text-error"
                    }`}
                  >
                    {request.status}
                  </span>
                </div>
                <span className="font-sans text-body-sm text-on-surface">
                  {Object.entries(request.proposedChanges)
                    .map(([key, value]) => `${key}: ${value}`)
                    .join(", ") || "No proposed changes"}
                </span>
                {request.rejectionReason ? (
                  <span className="font-sans text-body-sm text-error">
                    Rejection reason: {request.rejectionReason}
                  </span>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="flex items-start gap-2 rounded-xl border border-outline bg-background p-4">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-deep-teal" aria-hidden="true" />
        <span className="font-sans text-body-sm text-on-surface-variant">
          Operators cannot upload facility images or directly edit admin-controlled fields. Use the
          change request workflow above.
        </span>
      </div>
        </>
      )}
    </div>
  );
}
