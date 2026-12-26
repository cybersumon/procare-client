"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  Clock,
  ShieldCheck,
  Star,
  Wallet,
} from "lucide-react";

import { InstantConsultationPanel } from "@/components/clinical/instant-consultation-panel";
import { PatientStatusPill, appointmentTone } from "@/components/patient/patient-ui";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { doctorApi } from "@/lib/api/doctor";
import type { Appointment } from "@/lib/api/types";
import { useAuth } from "@/lib/auth/session";
import {
  formatDhakaDateTime,
  formatLocalDate,
  formatSlotTime,
  getAppointmentStatusLabel,
} from "@/lib/booking";
import { addDays, dhakaToday, formatDoctorDate } from "@/lib/doctor";
import { formatCurrency } from "@/lib/utils";

/** Asia/Dhaka সময় অনুযায়ী greeting। */
function dhakaGreeting(): string {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Dhaka",
      hour: "2-digit",
      hour12: false,
    }).format(new Date()),
  );
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function KpiCard({
  label,
  value,
  hint,
  accent = false,
}: {
  label: string;
  value: string;
  hint: string;
  accent?: boolean;
}) {
  return (
    <div className="flex flex-col gap-1 rounded-xl border border-outline bg-surface p-4">
      <span className="font-sans text-label-md text-on-surface-variant">{label}</span>
      <span
        className={`font-display text-headline-lg tabular-nums ${
          accent ? "text-deep-teal" : "text-on-surface"
        }`}
      >
        {value}
      </span>
      <span className="font-sans text-body-sm text-on-surface-variant">{hint}</span>
    </div>
  );
}

function QueueRow({ appointment }: { appointment: Appointment }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 py-3">
      <div className="flex min-w-0 items-center gap-3">
        <span className="shrink-0 rounded-lg bg-soft-mint px-2 py-1 font-sans text-label-md tabular-nums text-deep-teal">
          {formatSlotTime(appointment.start)}
        </span>
        <div className="flex min-w-0 flex-col">
          <span className="truncate font-display text-title-md text-on-surface">
            {appointment.bookingReference}
          </span>
          <span className="truncate font-sans text-body-sm tabular-nums text-on-surface-variant">
            {appointment.clinic} • {appointment.mode === "online" ? "Online" : "In-person"}
            {appointment.reason ? ` • ${appointment.reason}` : ""}
          </span>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <PatientStatusPill
          label={getAppointmentStatusLabel(appointment.status)}
          tone={appointmentTone(appointment.status)}
        />
        <Link
          href={`/dashboard/doctor/appointments/${appointment.id}`}
          className="rounded-full bg-deep-teal px-4 py-1.5 font-sans text-label-md text-on-primary transition-colors hover:bg-primary"
        >
          Open
        </Link>
      </div>
    </div>
  );
}

export default function DoctorOverviewPage() {
  const { user } = useAuth();
  const today = dhakaToday();
  const weekEnd = addDays(today, 7);

  const queueQuery = useQuery({
    queryKey: ["doctor-queue", "overview"],
    queryFn: () => doctorApi.queue({ limit: 50 }),
  });
  const analyticsQuery = useQuery({
    queryKey: ["doctor-analytics"],
    queryFn: () => doctorApi.analytics(),
    retry: false,
  });
  const applicationQuery = useQuery({
    queryKey: ["doctor-application"],
    queryFn: () => doctorApi.application(),
    retry: false,
  });
  const slotsQuery = useQuery({
    queryKey: ["doctor-slots", "overview", today, weekEnd],
    queryFn: () => doctorApi.slots({ from: today, to: weekEnd }),
    retry: false,
  });

  if (queueQuery.isLoading) {
    return (
      <div className="flex flex-col gap-6">
        <Skeleton className="h-36 w-full rounded-xl" />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
          <Skeleton className="h-28 rounded-xl" />
          <Skeleton className="h-28 rounded-xl" />
          <Skeleton className="h-28 rounded-xl" />
          <Skeleton className="h-28 rounded-xl" />
          <Skeleton className="h-28 rounded-xl" />
        </div>
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  if (queueQuery.isError) {
    return (
      <ErrorState
        message={getApiErrorMessage(queueQuery.error)}
        onRetry={() => void queueQuery.refetch()}
      />
    );
  }

  const appointments = queueQuery.data?.data ?? [];
  const analytics = analyticsQuery.data?.data;
  const application = applicationQuery.data?.data;
  const schedules = slotsQuery.data?.data ?? [];

  const todayAppointments = appointments.filter((item) => item.localDate === today);
  const upcoming = appointments.filter(
    (item) =>
      ["pending", "confirmed", "in_progress"].includes(item.status) &&
      item.localDate > today &&
      item.localDate <= weekEnd,
  );
  const pendingAction = todayAppointments.filter((item) => item.status === "confirmed");
  const completed = appointments.filter((item) => item.status === "completed");

  const todaySlots = schedules
    .filter((schedule) => schedule.localDate === today)
    .flatMap((schedule) => schedule.slots);
  const openSlots = todaySlots.filter((slot) => slot.state === "available").length;
  const bookedSlots = todaySlots.filter((slot) => slot.state === "booked").length;

  const isVerified =
    application?.verificationStatus === "approved" && application?.verifiedBadge === true;
  const verificationLabel =
    application?.verificationStatus === "approved"
      ? "Verified"
      : application?.verificationStatus === "rejected"
        ? "Rejected"
        : application?.verificationStatus === "pending"
          ? "Pending review"
          : "Not submitted";

  const recentActivity = [...appointments]
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .slice(0, 5);

  const displayName = application?.name ?? user?.name ?? "Doctor";

  return (
    <div className="flex flex-col gap-6">
      {/* Welcome banner */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-outline bg-surface p-5 lg:p-6">
        <div className="flex min-w-0 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-full border px-2.5 py-0.5 font-sans text-label-md ${
                isVerified
                  ? "border-mint-accent bg-soft-mint text-deep-teal"
                  : "border-outline bg-background text-on-surface-variant"
              }`}
            >
              {isVerified ? "Verified Doctor" : `Verification: ${verificationLabel}`}
            </span>
            <span className="font-sans text-body-sm tabular-nums text-on-surface-variant">
              {formatDoctorDate(today, { weekday: true, year: true })} • Asia/Dhaka
            </span>
          </div>
          <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
            {dhakaGreeting()}, {displayName}
          </h1>
          <p className="font-sans text-body-md text-on-surface-variant">
            You have <strong className="tabular-nums text-deep-teal">{todayAppointments.length}</strong>{" "}
            appointment{todayAppointments.length === 1 ? "" : "s"} scheduled today
            {application?.specialty ? ` • ${application.specialty}` : ""}.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/dashboard/doctor/calendar"
            className="inline-flex items-center gap-1.5 rounded-full border border-outline bg-surface px-4 py-2.5 font-sans text-label-lg text-on-surface transition-colors hover:bg-surface-container"
          >
            <CalendarRange className="h-4 w-4" aria-hidden="true" />
            <span>View Calendar</span>
          </Link>
          <Link
            href="/dashboard/doctor/availability"
            className="inline-flex items-center gap-1.5 rounded-full bg-deep-teal px-4 py-2.5 font-sans text-label-lg text-on-primary transition-colors hover:bg-primary"
          >
            <Clock className="h-4 w-4" aria-hidden="true" />
            <span>Update Time Slots</span>
          </Link>
        </div>
      </section>

      {/* KPI row */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <KpiCard
          label="Today's Visits"
          value={String(todayAppointments.length)}
          hint={`${pendingAction.length} awaiting start`}
          accent
        />
        <KpiCard
          label="Upcoming (7d)"
          value={String(upcoming.length)}
          hint="Scheduled ahead"
        />
        <KpiCard
          label="Pending Action"
          value={String(pendingAction.length)}
          hint="Confirmed, not started"
        />
        <KpiCard
          label="Completed"
          value={String(completed.length)}
          hint="Consultations logged"
        />
        <KpiCard
          label="Open Slots Today"
          value={String(openSlots)}
          hint={`${bookedSlots} booked`}
          accent
        />
      </section>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left column */}
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-8">
          {/* Today's queue */}
          <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex flex-col">
                <h2 className="font-display text-title-lg text-on-surface">Today&apos;s Appointment Queue</h2>
                <span className="font-sans text-body-sm text-on-surface-variant">
                  {formatDoctorDate(today, { weekday: true, year: true })}
                </span>
              </div>
              <Link
                href="/dashboard/doctor/appointments"
                className="font-sans text-label-md text-deep-teal hover:underline"
              >
                View All
              </Link>
            </div>

            {todayAppointments.length === 0 ? (
              <EmptyState
                title="No appointments today"
                description="Confirmed bookings for today will appear here."
              />
            ) : (
              <div className="divide-y divide-outline">
                {todayAppointments.map((appointment) => (
                  <QueueRow key={appointment.id} appointment={appointment} />
                ))}
              </div>
            )}
          </section>

          {/* Today's schedule */}
          <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-title-lg text-on-surface">Today&apos;s Schedule</h2>
              <Link
                href="/dashboard/doctor/availability"
                className="font-sans text-label-md text-deep-teal hover:underline"
              >
                Manage Slots
              </Link>
            </div>
            {slotsQuery.isLoading ? (
              <Skeleton className="h-20 w-full" />
            ) : slotsQuery.isError ? (
              <p className="font-sans text-body-sm text-on-surface-variant">
                {getApiErrorMessage(slotsQuery.error)}
              </p>
            ) : todaySlots.length === 0 ? (
              <p className="font-sans text-body-sm text-on-surface-variant">
                No time slots published for today.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {todaySlots
                  .slice()
                  .sort((a, b) => a.start.localeCompare(b.start))
                  .map((slot) => (
                    <span
                      key={slot.slotId}
                      className={`rounded-lg border px-2.5 py-1.5 font-sans text-label-md tabular-nums ${
                        slot.state === "available"
                          ? "border-mint-accent bg-soft-mint text-deep-teal"
                          : slot.state === "booked"
                            ? "border-outline bg-surface-container text-on-surface"
                            : "border-outline bg-background text-on-surface-variant"
                      }`}
                    >
                      {formatSlotTime(slot.start)} •{" "}
                      {slot.state === "available" ? "Open" : slot.state === "booked" ? "Booked" : "Held"}
                    </span>
                  ))}
              </div>
            )}
          </section>

          {/* Recent activity */}
          <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-5">
            <h2 className="font-display text-title-lg text-on-surface">Recent Activity</h2>
            {recentActivity.length === 0 ? (
              <p className="font-sans text-body-sm text-on-surface-variant">
                No appointment activity yet.
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                {recentActivity.map((appointment) => (
                  <div
                    key={appointment.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-outline bg-background p-3"
                  >
                    <div className="flex min-w-0 flex-col">
                      <span className="truncate font-sans text-label-lg text-on-surface">
                        {appointment.bookingReference} • {getAppointmentStatusLabel(appointment.status)}
                      </span>
                      <span className="truncate font-sans text-body-sm tabular-nums text-on-surface-variant">
                        {formatLocalDate(appointment.localDate, { weekday: true })} •{" "}
                        {formatSlotTime(appointment.start)} • Updated {formatDhakaDateTime(appointment.updatedAt)}
                      </span>
                    </div>
                    <Link
                      href={`/dashboard/doctor/appointments/${appointment.id}`}
                      className="inline-flex items-center gap-1 font-sans text-label-md text-deep-teal hover:underline"
                    >
                      <span>Details</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right column */}
        <aside className="flex min-w-0 flex-col gap-6 lg:col-span-4">
          {/* Earnings */}
          <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-5">
            <h2 className="font-display text-title-lg text-on-surface">Earnings Summary</h2>
            {analyticsQuery.isLoading ? (
              <Skeleton className="h-20 w-full" />
            ) : analyticsQuery.isError ? (
              <p className="font-sans text-body-sm text-on-surface-variant">
                {getApiErrorMessage(analyticsQuery.error)}
              </p>
            ) : analytics ? (
              <>
                <div className="flex items-center justify-between rounded-lg bg-background p-3">
                  <span className="flex items-center gap-2 font-sans text-body-sm text-on-surface-variant">
                    <Wallet className="h-4 w-4" aria-hidden="true" />
                    Verified revenue
                  </span>
                  <span className="font-display text-title-md tabular-nums text-deep-teal">
                    {formatCurrency(analytics.revenue, analytics.currency)}
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-lg bg-background p-3">
                  <span className="flex items-center gap-2 font-sans text-body-sm text-on-surface-variant">
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    Paid appointments
                  </span>
                  <span className="font-display text-title-md tabular-nums text-on-surface">
                    {analytics.paidAppointmentCount}
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-lg bg-background p-3">
                  <span className="flex items-center gap-2 font-sans text-body-sm text-on-surface-variant">
                    <Star className="h-4 w-4" aria-hidden="true" />
                    Average rating
                  </span>
                  <span className="font-display text-title-md tabular-nums text-on-surface">
                    {analytics.averageRating !== null
                      ? `${analytics.averageRating.toFixed(1)} (${analytics.reviewCount})`
                      : "No reviews"}
                  </span>
                </div>
                <p className="font-sans text-body-sm text-on-surface-variant">
                  Total appointments: {analytics.totalAppointments}
                </p>
              </>
            ) : null}
          </section>

          {/* Verification */}
          <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-5">
            <h2 className="font-display text-title-lg text-on-surface">Verification Status</h2>
            {applicationQuery.isLoading ? (
              <Skeleton className="h-16 w-full" />
            ) : applicationQuery.isError ? (
              <p className="font-sans text-body-sm text-on-surface-variant">
                {getApiErrorMessage(applicationQuery.error)}
              </p>
            ) : application ? (
              <div className="flex flex-col gap-2">
                <span
                  className={`inline-flex w-fit items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-sans text-label-md ${
                    isVerified
                      ? "border-mint-accent bg-soft-mint text-deep-teal"
                      : "border-outline bg-background text-on-surface-variant"
                  }`}
                >
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  {verificationLabel}
                </span>
                {application.specialty ? (
                  <span className="font-sans text-body-sm text-on-surface-variant">
                    Specialty: {application.specialty}
                  </span>
                ) : null}
                {application.clinic ? (
                  <span className="font-sans text-body-sm text-on-surface-variant">
                    Chamber: {application.clinic}
                  </span>
                ) : null}
                {application.rejectionReason ? (
                  <span className="font-sans text-body-sm text-error">
                    Reason: {application.rejectionReason}
                  </span>
                ) : null}
              </div>
            ) : null}
          </section>

          {/* Instant consultation — doctor-controlled availability ও incoming requests */}
          <InstantConsultationPanel />

          {/* Quick actions */}
          <section className="flex flex-col gap-2 rounded-xl border border-outline bg-surface p-5">
            <h2 className="font-display text-title-lg text-on-surface">Quick Actions</h2>
            <Link
              href="/dashboard/doctor/appointments"
              className="flex items-center justify-between rounded-lg border border-outline bg-background px-3 py-2.5 font-sans text-label-lg text-on-surface transition-colors hover:bg-surface-container"
            >
              <span className="flex items-center gap-2">
                <CalendarDays className="h-4 w-4" aria-hidden="true" />
                Appointments
              </span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              href="/dashboard/doctor/consultations"
              className="flex items-center justify-between rounded-lg border border-outline bg-background px-3 py-2.5 font-sans text-label-lg text-on-surface transition-colors hover:bg-surface-container"
            >
              <span className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                Consultations
              </span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              href="/dashboard/doctor/availability"
              className="flex items-center justify-between rounded-lg border border-outline bg-background px-3 py-2.5 font-sans text-label-lg text-on-surface transition-colors hover:bg-surface-container"
            >
              <span className="flex items-center gap-2">
                <Clock className="h-4 w-4" aria-hidden="true" />
                Availability &amp; Slots
              </span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </section>
        </aside>
      </div>
    </div>
  );
}
