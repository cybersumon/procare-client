"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  Building2,
  CalendarClock,
  FileDiff,
  ShieldCheck,
  Stethoscope,
  UserCog,
  Users,
  Wallet,
} from "lucide-react";

import { PatientStatusPill, appointmentTone } from "@/components/patient/patient-ui";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { adminAnalyticsApi, adminAppointmentsApi, adminUsersApi } from "@/lib/api/admin";
import { adminDoctorsApi } from "@/lib/api/doctors";
import { adminFacilitiesApi } from "@/lib/api/facilities";
import { useAuth } from "@/lib/auth/session";
import { formatDhakaDateTime, getAppointmentStatusLabel } from "@/lib/booking";
import { formatCurrency } from "@/lib/utils";

export default function AdminOverviewPage() {
  const { user } = useAuth();
  const enabled = user?.role === "admin";

  const analyticsQuery = useQuery({
    queryKey: ["admin-analytics"],
    queryFn: () => adminAnalyticsApi.get(),
    enabled,
    retry: false,
  });

  // Server-side role filter — একটি page নয়, total-ই ব্যবহার করি।
  const patientsQuery = useQuery({
    queryKey: ["admin-count", "patients"],
    queryFn: () => adminUsersApi.list({ role: "user", limit: 1 }),
    enabled,
    retry: false,
  });
  const doctorsQuery = useQuery({
    queryKey: ["admin-count", "doctors"],
    queryFn: () => adminUsersApi.list({ role: "doctor", limit: 1 }),
    enabled,
    retry: false,
  });
  const operatorsQuery = useQuery({
    queryKey: ["admin-count", "operators"],
    queryFn: () => adminUsersApi.list({ role: "operator", limit: 1 }),
    enabled,
    retry: false,
  });

  const verifiedDoctorsQuery = useQuery({
    queryKey: ["admin-count", "verified-doctors"],
    queryFn: () => adminDoctorsApi.list({ status: "approved", limit: 1 }),
    enabled,
    retry: false,
  });
  const pendingDoctorsQuery = useQuery({
    queryKey: ["admin-count", "pending-doctors"],
    queryFn: () => adminDoctorsApi.list({ status: "pending", limit: 1 }),
    enabled,
    retry: false,
  });

  const facilitiesQuery = useQuery({
    queryKey: ["admin-count", "facilities"],
    queryFn: () => adminFacilitiesApi.list({ limit: 1 }),
    enabled,
    retry: false,
  });
  const activeFacilitiesQuery = useQuery({
    queryKey: ["admin-count", "active-facilities"],
    queryFn: () => adminFacilitiesApi.list({ status: "active", limit: 1 }),
    enabled,
    retry: false,
  });

  const recentAppointmentsQuery = useQuery({
    queryKey: ["admin-recent-appointments"],
    queryFn: () => adminAppointmentsApi.list({ limit: 5 }),
    enabled,
    retry: false,
  });

  const pendingDoctorsListQuery = useQuery({
    queryKey: ["admin-pending-doctor-list"],
    queryFn: () => adminDoctorsApi.list({ status: "pending", limit: 3 }),
    enabled,
    retry: false,
  });

  const facilitiesForRequestsQuery = useQuery({
    queryKey: ["admin-facilities-for-requests"],
    queryFn: () => adminFacilitiesApi.list({ limit: 50 }),
    enabled,
    retry: false,
  });

  const facilities = useMemo(
    () => facilitiesForRequestsQuery.data?.data ?? [],
    [facilitiesForRequestsQuery.data],
  );

  // Pending change requests — প্রতিটি facility-র pending list থেকে total যোগ করি।
  const pendingRequestsQuery = useQuery({
    queryKey: ["admin-pending-change-requests", facilities.map((f) => f.id).join(",")],
    queryFn: async () => {
      const results = await Promise.all(
        facilities.map(async (facility) => {
          const response = await adminFacilitiesApi.changeRequests(facility.id, {
            status: "pending",
            limit: 3,
          });
          return {
            total: response.total,
            items: response.data.map((request) => ({
              ...request,
              facilityName: facility.name,
            })),
          };
        }),
      );
      return {
        total: results.reduce((sum, item) => sum + item.total, 0),
        items: results.flatMap((item) => item.items),
      };
    },
    enabled: facilities.length > 0,
    retry: false,
  });

  if (user && user.role !== "admin") {
    return <ErrorState message="This page is available to administrators only." />;
  }

  const analytics = analyticsQuery.data?.data;
  const recentAppointments = recentAppointmentsQuery.data?.data ?? [];
  const pendingDoctors = pendingDoctorsListQuery.data?.data ?? [];
  const pendingRequests = pendingRequestsQuery.data?.items ?? [];
  const pendingRequestTotal = pendingRequestsQuery.data?.total ?? null;

  const metric = (
    label: string,
    value: number | null | undefined,
    isLoading: boolean,
    isError: boolean,
    hint: string,
  ) => (
    <div className="flex flex-col gap-1 rounded-xl border border-outline bg-surface p-4">
      <span className="font-sans text-body-sm text-on-surface-variant">{label}</span>
      <p className="font-display text-headline-md tabular-nums text-on-surface">
        {isLoading ? "—" : isError || value === null || value === undefined ? "—" : value}
      </p>
      <span className="font-sans text-label-md text-on-surface-variant">
        {isError ? "Unavailable" : hint}
      </span>
    </div>
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
          Platform Overview
        </h1>
        <p className="font-sans text-body-md text-on-surface-variant">
          ProCare Central Administration
        </p>
      </div>

      {/* KPI grid */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {metric(
          "Registered Patients",
          patientsQuery.data?.total,
          patientsQuery.isLoading,
          patientsQuery.isError,
          "Patient accounts",
        )}
        {metric(
          "Doctors (Verified / Total)",
          doctorsQuery.data?.total,
          doctorsQuery.isLoading,
          doctorsQuery.isError,
          verifiedDoctorsQuery.isError
            ? "Verified count unavailable"
            : `${verifiedDoctorsQuery.data?.total ?? 0} verified`,
        )}
        {metric(
          "Pending Doctor Verifications",
          pendingDoctorsQuery.data?.total,
          pendingDoctorsQuery.isLoading,
          pendingDoctorsQuery.isError,
          "Awaiting review",
        )}
        {metric(
          "Facilities (Active / Total)",
          facilitiesQuery.data?.total,
          facilitiesQuery.isLoading,
          facilitiesQuery.isError,
          activeFacilitiesQuery.isError
            ? "Active count unavailable"
            : `${activeFacilitiesQuery.data?.total ?? 0} active`,
        )}
        {metric(
          "Facility Operators",
          operatorsQuery.data?.total,
          operatorsQuery.isLoading,
          operatorsQuery.isError,
          "Operator accounts",
        )}
        {metric(
          "Active Appointments",
          analytics?.activeAppointments,
          analyticsQuery.isLoading,
          analyticsQuery.isError,
          "Confirmed, in-progress & held",
        )}
        {metric(
          "Pending Change Requests",
          pendingRequestTotal,
          facilitiesForRequestsQuery.isLoading || pendingRequestsQuery.isLoading,
          pendingRequestsQuery.isError,
          "Awaiting admin approval",
        )}
        <div className="flex flex-col gap-1 rounded-xl border border-outline bg-surface p-4">
          <span className="font-sans text-body-sm text-on-surface-variant">
            Verified Payment Volume
          </span>
          <p className="font-display text-headline-md tabular-nums text-deep-teal">
            {analyticsQuery.isLoading
              ? "—"
              : analyticsQuery.isError || !analytics
                ? "—"
                : formatCurrency(analytics.revenue, analytics.currency)}
          </p>
          <span className="font-sans text-label-md text-on-surface-variant">
            {analyticsQuery.isError
              ? "Unavailable"
              : `${analytics?.paidAppointmentCount ?? 0} paid appointments`}
          </span>
        </div>
      </section>

      {/* Quick actions */}
      <section className="flex flex-wrap gap-2">
        <Link
          href="/dashboard/admin/doctors/verification"
          className="inline-flex items-center gap-1.5 rounded-full bg-deep-teal px-4 py-2 font-sans text-label-md text-on-primary transition-colors hover:bg-primary"
        >
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          Review Doctor Approvals
        </Link>
        <Link
          href="/dashboard/admin/change-requests"
          className="inline-flex items-center gap-1.5 rounded-full border border-outline bg-surface px-4 py-2 font-sans text-label-md text-on-surface transition-colors hover:bg-surface-container"
        >
          <FileDiff className="h-4 w-4" aria-hidden="true" />
          Review Change Requests
        </Link>
        <Link
          href="/dashboard/admin/facilities/new"
          className="inline-flex items-center gap-1.5 rounded-full border border-outline bg-surface px-4 py-2 font-sans text-label-md text-on-surface transition-colors hover:bg-surface-container"
        >
          <Building2 className="h-4 w-4" aria-hidden="true" />
          Add Facility
        </Link>
        <Link
          href="/dashboard/admin/operators"
          className="inline-flex items-center gap-1.5 rounded-full border border-outline bg-surface px-4 py-2 font-sans text-label-md text-on-surface transition-colors hover:bg-surface-container"
        >
          <UserCog className="h-4 w-4" aria-hidden="true" />
          Manage Operators
        </Link>
      </section>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Approval center */}
        <section className="flex min-w-0 flex-col gap-3 rounded-xl border border-outline bg-surface p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-title-lg text-on-surface">Approval Center</h2>
            <span className="font-sans text-body-sm text-on-surface-variant">
              Pending doctor verifications &amp; facility change requests
            </span>
          </div>

          {pendingDoctorsListQuery.isLoading || pendingRequestsQuery.isLoading ? (
            <div className="flex flex-col gap-2">
              <Skeleton className="h-16 w-full rounded-lg" />
              <Skeleton className="h-16 w-full rounded-lg" />
            </div>
          ) : pendingDoctorsListQuery.isError && pendingRequestsQuery.isError ? (
            <ErrorState
              message={getApiErrorMessage(
                pendingDoctorsListQuery.error ?? pendingRequestsQuery.error,
              )}
              onRetry={() => {
                void pendingDoctorsListQuery.refetch();
                void pendingRequestsQuery.refetch();
              }}
            />
          ) : pendingDoctors.length === 0 && pendingRequests.length === 0 ? (
            <EmptyState
              title="Nothing awaiting review"
              description="New doctor verifications and facility change requests will appear here."
            />
          ) : (
            <div className="flex flex-col gap-2">
              {pendingDoctors.map((doctor) => (
                <div
                  key={doctor.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-background px-4 py-3"
                >
                  <div className="flex min-w-0 flex-col">
                    <span className="truncate font-sans text-label-lg text-on-surface">
                      {doctor.name} • {doctor.specialty}
                    </span>
                    <span className="font-sans text-body-sm text-on-surface-variant">
                      {doctor.registrationNumber
                        ? `BM&DC Reg ${doctor.registrationNumber}`
                        : "Registration number not provided"}{" "}
                      • Submitted {formatDhakaDateTime(doctor.createdAt)}
                    </span>
                  </div>
                  <Link
                    href="/dashboard/admin/doctors/verification"
                    className="shrink-0 rounded-full bg-deep-teal px-4 py-1.5 font-sans text-label-md text-on-primary transition-colors hover:bg-primary"
                  >
                    Review
                  </Link>
                </div>
              ))}
              {pendingRequests.map((request) => (
                <div
                  key={request.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-background px-4 py-3"
                >
                  <div className="flex min-w-0 flex-col">
                    <span className="truncate font-sans text-label-lg text-on-surface">
                      #{request.id.slice(-6).toUpperCase()} • {request.facilityName}
                    </span>
                    <span className="font-sans text-body-sm text-on-surface-variant">
                      {Object.keys(request.proposedChanges ?? {}).length} proposed field change
                      {Object.keys(request.proposedChanges ?? {}).length === 1 ? "" : "s"} •
                      Submitted {formatDhakaDateTime(request.createdAt)}
                    </span>
                  </div>
                  <Link
                    href="/dashboard/admin/change-requests"
                    className="shrink-0 rounded-full border border-outline bg-surface px-4 py-1.5 font-sans text-label-md text-on-surface transition-colors hover:bg-surface-container"
                  >
                    Review
                  </Link>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Recent activity */}
        <section className="flex min-w-0 flex-col gap-3 rounded-xl border border-outline bg-surface p-5 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-title-lg text-on-surface">Recent Appointments</h2>
            <CalendarClock className="h-4 w-4 text-deep-teal" aria-hidden="true" />
          </div>
          {recentAppointmentsQuery.isLoading ? (
            <div className="flex flex-col gap-2">
              <Skeleton className="h-14 w-full rounded-lg" />
              <Skeleton className="h-14 w-full rounded-lg" />
            </div>
          ) : recentAppointmentsQuery.isError ? (
            <ErrorState
              message={getApiErrorMessage(recentAppointmentsQuery.error)}
              onRetry={() => void recentAppointmentsQuery.refetch()}
            />
          ) : recentAppointments.length === 0 ? (
            <EmptyState
              title="No appointments yet"
              description="Recent platform appointments will appear here."
            />
          ) : (
            <div className="flex flex-col gap-2">
              {recentAppointments.map((appointment) => (
                <div
                  key={appointment.id}
                  className="flex flex-col gap-1 rounded-lg bg-background px-4 py-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-sans text-label-md tabular-nums text-primary">
                      {appointment.bookingReference}
                    </span>
                    <PatientStatusPill
                      label={getAppointmentStatusLabel(appointment.status)}
                      tone={appointmentTone(appointment.status)}
                    />
                  </div>
                  <span className="font-sans text-body-sm text-on-surface">
                    {appointment.doctorName}
                  </span>
                  <span className="font-sans text-body-sm tabular-nums text-on-surface-variant">
                    {formatDhakaDateTime(appointment.startAt)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Top specialties */}
      <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-title-lg text-on-surface">Top Specialties</h2>
          <Stethoscope className="h-4 w-4 text-deep-teal" aria-hidden="true" />
        </div>
        {analyticsQuery.isLoading ? (
          <Skeleton className="h-20 w-full rounded-lg" />
        ) : analyticsQuery.isError ? (
          <p className="font-sans text-body-sm text-on-surface-variant">
            {getApiErrorMessage(analyticsQuery.error)}
          </p>
        ) : (analytics?.topSpecialties ?? []).length === 0 ? (
          <p className="font-sans text-body-sm text-on-surface-variant">
            No specialty activity recorded yet.
          </p>
        ) : (
          <div className="flex flex-col gap-2">
            {(analytics?.topSpecialties ?? []).map((row) => (
              <div
                key={row.specialty}
                className="flex items-center justify-between gap-2 rounded-lg bg-background px-4 py-3"
              >
                <span className="font-sans text-label-lg text-on-surface">{row.specialty}</span>
                <span className="font-sans text-body-sm tabular-nums text-on-surface-variant">
                  {row.appointmentCount} appointment{row.appointmentCount === 1 ? "" : "s"}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="flex flex-wrap gap-2">
        <Link
          href="/dashboard/admin/patients"
          className="inline-flex items-center gap-1.5 font-sans text-label-md text-deep-teal hover:text-primary"
        >
          <Users className="h-4 w-4" aria-hidden="true" />
          Patient Management
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
        <Link
          href="/dashboard/admin/doctors"
          className="inline-flex items-center gap-1.5 font-sans text-label-md text-deep-teal hover:text-primary"
        >
          <Stethoscope className="h-4 w-4" aria-hidden="true" />
          Doctor Management
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
        <Link
          href="/dashboard/admin/facilities"
          className="inline-flex items-center gap-1.5 font-sans text-label-md text-deep-teal hover:text-primary"
        >
          <Building2 className="h-4 w-4" aria-hidden="true" />
          Healthcare Facilities
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
        <Link
          href="/dashboard/admin/departments"
          className="inline-flex items-center gap-1.5 font-sans text-label-md text-deep-teal hover:text-primary"
        >
          <Wallet className="h-4 w-4" aria-hidden="true" />
          Departments &amp; Specialties
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
