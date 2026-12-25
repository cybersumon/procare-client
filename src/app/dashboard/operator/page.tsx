"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Building2, FileDiff, Stethoscope } from "lucide-react";

import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { operatorFacilitiesApi } from "@/lib/api/facilities";
import { operatorApi } from "@/lib/api/operator";
import { useAuth } from "@/lib/auth/session";
import { formatDhakaDateTime } from "@/lib/booking";
import { dhakaToday, formatDoctorDate, formatMonthLabel } from "@/lib/doctor";
import { getFacilityTypeLabel, isOptimizableImage } from "@/lib/media";
import { formatCurrency } from "@/lib/utils";

export default function OperatorOverviewPage() {
  const { user } = useAuth();
  const today = dhakaToday();
  const [selectedFacilityId, setSelectedFacilityId] = useState<string>("");

  const facilitiesQuery = useQuery({
    queryKey: ["operator-facilities"],
    queryFn: () => operatorFacilitiesApi.list(),
    enabled: user?.role === "operator",
  });

  const facilities = useMemo(() => facilitiesQuery.data?.data ?? [], [facilitiesQuery.data]);
  const activeFacilityId = selectedFacilityId || facilities[0]?.id || "";
  const activeFacility = facilities.find((item) => item.id === activeFacilityId) ?? null;

  const analyticsQuery = useQuery({
    queryKey: ["operator-facility-analytics", activeFacilityId],
    queryFn: () => operatorFacilitiesApi.analytics(activeFacilityId),
    enabled: Boolean(activeFacilityId),
    retry: false,
  });

  const profileQuery = useQuery({
    queryKey: ["operator-facility-profile", activeFacilityId],
    queryFn: () => operatorApi.facilityProfile(activeFacilityId),
    enabled: Boolean(activeFacilityId),
    retry: false,
  });

  const requestsQuery = useQuery({
    queryKey: ["operator-facility-requests", activeFacilityId],
    queryFn: () => operatorFacilitiesApi.changeRequests(activeFacilityId, { limit: 5 }),
    enabled: Boolean(activeFacilityId),
    retry: false,
  });

  const slotsQuery = useQuery({
    queryKey: ["operator-facility-slots", activeFacilityId, today],
    queryFn: () => operatorApi.facilitySlots(activeFacilityId, { localDate: today }),
    enabled: Boolean(activeFacilityId),
    retry: false,
  });

  // Today's Visits — প্রকৃত appointment ডেটা (slot নয়)।
  const todayAppointmentsQuery = useQuery({
    queryKey: ["operator-appointments", activeFacilityId, "today"],
    queryFn: () => operatorApi.appointments(activeFacilityId, { localDate: today, limit: 1 }),
    enabled: Boolean(activeFacilityId),
    retry: false,
  });

  if (facilitiesQuery.isLoading) {
    return (
      <div className="flex flex-col gap-6">
        <Skeleton className="h-44 w-full rounded-2xl" />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
          <Skeleton className="h-24 rounded-xl" />
          <Skeleton className="h-24 rounded-xl" />
          <Skeleton className="h-24 rounded-xl" />
          <Skeleton className="h-24 rounded-xl" />
          <Skeleton className="h-24 rounded-xl" />
        </div>
        <Skeleton className="h-56 w-full rounded-2xl" />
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
      <div className="flex flex-col gap-6">
        <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
          Facility Operator Overview
        </h1>
        <EmptyState
          title="No assigned facilities"
          description="Contact a ProCare Platform Administrator to receive an active facility operator assignment."
        />
      </div>
    );
  }

  const analytics = analyticsQuery.data?.data;
  const profile = profileQuery.data?.data;
  const requests = requestsQuery.data?.data ?? [];
  const todaySlots = slotsQuery.data?.data ?? [];
  const pendingRequests = requests.filter((item) => item.status === "pending");
  const monthly = analytics?.monthly ?? [];
  const maxMonthly = Math.max(1, ...monthly.map((row) => row.total));

  const todayVisits = todayAppointmentsQuery.data?.total ?? null;
  const openSlots = todaySlots.filter((slot) => slot.state === "available").length;

  return (
    <div className="flex flex-col gap-6">
      {/* Welcome banner */}
      <section className="grid grid-cols-1 items-center gap-5 rounded-2xl border border-outline bg-surface p-5 lg:grid-cols-12 lg:p-6">
        <div className="flex min-w-0 flex-col gap-2 lg:col-span-8">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-mint-accent bg-soft-mint px-2.5 py-0.5 font-sans text-label-md text-deep-teal">
              Operational • {activeFacility?.city ?? "—"}
            </span>
            <span className="font-sans text-body-sm tabular-nums text-on-surface-variant">
              {formatDoctorDate(today, { weekday: true, year: true })}
            </span>
          </div>
          <h1 className="font-display text-headline-md text-on-surface">
            Welcome back, {user?.name ?? "Operator"} — {activeFacility?.name ?? "Facility"}
          </h1>
          <p className="font-sans text-body-sm text-on-surface-variant">
            All metrics, appointments, schedules, and change requests below are strictly scoped to
            your authorized assignment at {activeFacility?.name ?? "this facility"}.
          </p>

          {facilities.length > 1 ? (
            <label className="mt-1 flex max-w-xs flex-col gap-1">
              <span className="font-sans text-label-md text-on-surface-variant">
                Active facility
              </span>
              <select
                value={activeFacilityId}
                onChange={(event) => setSelectedFacilityId(event.target.value)}
                className="rounded-full border border-outline bg-surface px-4 py-2 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
              >
                {facilities.map((facility) => (
                  <option key={facility.id} value={facility.id}>
                    {facility.name}
                  </option>
                ))}
              </select>
            </label>
          ) : null}

          <div className="flex flex-wrap items-center gap-2 pt-2">
            <Link
              href={`/dashboard/operator/facilities/${activeFacilityId}`}
              className="rounded-full bg-deep-teal px-5 py-2 font-sans text-label-md text-on-primary transition-colors hover:bg-primary"
            >
              Request Facility Changes
            </Link>
            <Link
              href="/dashboard/operator/facilities"
              className="rounded-full border border-outline bg-surface px-5 py-2 font-sans text-label-md text-on-surface transition-colors hover:bg-surface-container"
            >
              View Facilities
            </Link>
          </div>
        </div>

        <div className="lg:col-span-4">
          {isOptimizableImage(activeFacility?.imageUrl) ? (
            <span className="relative block h-36 w-full overflow-hidden rounded-xl border border-outline">
              <Image
                src={activeFacility?.imageUrl as string}
                alt={activeFacility?.name ?? "Facility"}
                fill
                sizes="(max-width: 1024px) 100vw, 33vw"
                className="object-cover"
              />
            </span>
          ) : (
            <span className="flex h-36 w-full items-center justify-center rounded-xl border border-outline bg-surface-container text-deep-teal">
              <Building2 className="h-10 w-10" aria-hidden="true" />
            </span>
          )}
        </div>
      </section>

      {/* KPI strip */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <div className="flex flex-col gap-1 rounded-xl border border-outline bg-surface p-4">
          <span className="font-sans text-body-sm text-on-surface-variant">Total Appointments</span>
          <p className="font-display text-headline-md tabular-nums text-on-surface">
            {analytics?.totalAppointments ?? "—"}
          </p>
          <span className="font-sans text-label-md text-deep-teal">Facility-scoped</span>
        </div>
        <div className="flex flex-col gap-1 rounded-xl border border-outline bg-surface p-4">
          <span className="font-sans text-body-sm text-on-surface-variant">Today&apos;s Visits</span>
          <p className="font-display text-headline-md tabular-nums text-deep-teal">
            {todayAppointmentsQuery.isLoading
              ? "—"
              : todayAppointmentsQuery.isError
                ? "—"
                : todayVisits}
          </p>
          <span className="font-sans text-label-md text-on-surface-variant">
            {todayAppointmentsQuery.isError
              ? "Unavailable"
              : `${openSlots} available slot${openSlots === 1 ? "" : "s"}`}
          </span>
        </div>
        <div className="flex flex-col gap-1 rounded-xl border border-outline bg-surface p-4">
          <span className="font-sans text-body-sm text-on-surface-variant">Affiliated Doctors</span>
          <p className="font-display text-headline-md tabular-nums text-on-surface">
            {profile?.doctors.length ?? "—"}
          </p>
          <span className="font-sans text-label-md text-on-surface-variant">Admin-assigned</span>
        </div>
        <div className="flex flex-col gap-1 rounded-xl border border-outline bg-surface p-4">
          <span className="font-sans text-body-sm text-on-surface-variant">Departments</span>
          <p className="font-display text-headline-md tabular-nums text-on-surface">
            {profile?.departments.length ?? "—"}
          </p>
          <span className="font-sans text-label-md text-on-surface-variant">Active</span>
        </div>
        <div className="flex flex-col gap-1 rounded-xl border border-mint-accent bg-soft-mint p-4">
          <span className="font-sans text-body-sm text-deep-teal">Verified Revenue</span>
          <p className="font-display text-headline-md tabular-nums text-deep-teal">
            {analytics ? formatCurrency(analytics.revenue, analytics.currency) : "—"}
          </p>
          <span className="font-sans text-label-md text-on-surface-variant">SSLCommerz verified</span>
        </div>
      </section>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Monthly volume */}
        <section className="flex min-w-0 flex-col gap-4 rounded-2xl border border-outline bg-surface p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-title-md text-on-surface">
                Monthly Appointment Volume
              </h2>
              <p className="font-sans text-body-sm text-on-surface-variant">
                {activeFacility?.name ?? "Facility"}
              </p>
            </div>
            <Link
              href={`/dashboard/operator/facilities/${activeFacilityId}`}
              className="font-sans text-label-md text-deep-teal hover:underline"
            >
              Full Analytics
            </Link>
          </div>

          {analyticsQuery.isLoading ? (
            <Skeleton className="h-36 w-full" />
          ) : analyticsQuery.isError ? (
            <p className="font-sans text-body-sm text-on-surface-variant">
              {getApiErrorMessage(analyticsQuery.error)}
            </p>
          ) : monthly.length === 0 ? (
            <EmptyState
              title="No monthly data"
              description="Monthly appointment volume will appear once appointments exist."
            />
          ) : (
            <div className="flex items-end gap-3 overflow-x-auto pb-2">
              {monthly.map((row) => {
                const heightPercent = Math.round((row.total / maxMonthly) * 100);
                return (
                  <div key={row.month} className="flex min-w-12 flex-1 flex-col items-center gap-1.5">
                    <span className="font-sans text-label-md tabular-nums text-on-surface">
                      {row.total}
                    </span>
                    <div className="flex h-32 w-full items-end">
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
          )}
        </section>

        {/* Recent change requests */}
        <section className="flex min-w-0 flex-col gap-3 rounded-2xl border border-outline bg-surface p-5 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-title-md text-on-surface">Recent Change Requests</h2>
            <Link
              href={`/dashboard/operator/facilities/${activeFacilityId}`}
              className="font-sans text-label-md text-deep-teal hover:underline"
            >
              View All
            </Link>
          </div>
          {requestsQuery.isLoading ? (
            <Skeleton className="h-24 w-full" />
          ) : requestsQuery.isError ? (
            <p className="font-sans text-body-sm text-on-surface-variant">
              {getApiErrorMessage(requestsQuery.error)}
            </p>
          ) : requests.length === 0 ? (
            <p className="font-sans text-body-sm text-on-surface-variant">
              No change requests submitted yet.
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              {requests.map((request) => (
                <div
                  key={request.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-outline bg-background p-3"
                >
                  <div className="flex min-w-0 flex-col">
                    <span className="truncate font-sans text-label-lg text-on-surface">
                      {Object.keys(request.proposedChanges).join(", ") || "Profile update"}
                    </span>
                    <span className="truncate font-sans text-body-sm tabular-nums text-on-surface-variant">
                      {formatDhakaDateTime(request.createdAt)}
                    </span>
                  </div>
                  <span
                    className={`shrink-0 rounded-full border px-2.5 py-0.5 font-sans text-label-md ${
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
              ))}
            </div>
          )}
          {pendingRequests.length > 0 ? (
            <p className="font-sans text-body-sm text-on-surface-variant">
              {pendingRequests.length} pending request{pendingRequests.length === 1 ? "" : "s"}{" "}
              awaiting administrator approval.
            </p>
          ) : null}
        </section>
      </div>

      {/* Quick actions */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Link
          href="/dashboard/operator/doctors"
          className="flex items-center justify-between rounded-xl border border-outline bg-surface p-4 transition-colors hover:bg-surface-container"
        >
          <span className="flex items-center gap-2 font-sans text-label-lg text-on-surface">
            <Stethoscope className="h-4 w-4 text-deep-teal" aria-hidden="true" />
            Affiliated Doctors
          </span>
          <ArrowRight className="h-4 w-4 text-on-surface-variant" aria-hidden="true" />
        </Link>
        <Link
          href="/dashboard/operator/departments"
          className="flex items-center justify-between rounded-xl border border-outline bg-surface p-4 transition-colors hover:bg-surface-container"
        >
          <span className="flex items-center gap-2 font-sans text-label-lg text-on-surface">
            <Building2 className="h-4 w-4 text-deep-teal" aria-hidden="true" />
            Departments
          </span>
          <ArrowRight className="h-4 w-4 text-on-surface-variant" aria-hidden="true" />
        </Link>
        <Link
          href={`/dashboard/operator/facilities/${activeFacilityId}`}
          className="flex items-center justify-between rounded-xl border border-outline bg-surface p-4 transition-colors hover:bg-surface-container"
        >
          <span className="flex items-center gap-2 font-sans text-label-lg text-on-surface">
            <FileDiff className="h-4 w-4 text-deep-teal" aria-hidden="true" />
            Facility Management
          </span>
          <ArrowRight className="h-4 w-4 text-on-surface-variant" aria-hidden="true" />
        </Link>
      </section>

      <p className="font-sans text-body-sm text-on-surface-variant">
        {activeFacility
          ? `${getFacilityTypeLabel(activeFacility.type)} • ${activeFacility.address}`
          : ""}
        {monthly.length > 0
          ? ` • Monthly data: ${formatMonthLabel(`${monthly[0].month}-01`)} – ${formatMonthLabel(
              `${monthly[monthly.length - 1].month}-01`,
            )}`
          : ""}
      </p>
    </div>
  );
}
