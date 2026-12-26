"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  CalendarClock,
  CalendarPlus,
  CheckCircle2,
  Heart,
  Receipt,
  ShieldCheck,
  Sparkles,
  Stethoscope,
} from "lucide-react";

import {
  PatientAvatar,
  PatientStatusPill,
  appointmentTone,
  paymentTone,
} from "@/components/patient/patient-ui";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { appointmentsApi, paymentsApi } from "@/lib/api/appointments";
import { consultationsApi, notificationsApi, wishlistApi } from "@/lib/api/patient";
import { useAuth } from "@/lib/auth/session";
import { ROLE_LABELS } from "@/lib/auth/roles";
import {
  formatDhakaDateTime,
  formatLocalDate,
  formatSlotTime,
  getAppointmentStatusLabel,
  getPaymentStatusLabel,
} from "@/lib/booking";
import { formatCurrency } from "@/lib/utils";
import { useNow } from "@/lib/use-now";

/** Non-patient role-এর আগের overview (অপরিবর্তিত আচরণ)। */
function NonPatientOverview({ role, name }: { role: "doctor" | "operator" | "admin"; name: string }) {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Welcome, {name}</h1>
        <p className="mt-1 text-sm text-slate-600">
          Signed in as {ROLE_LABELS[role]}. Use the navigation to manage your ProCare activity.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Dashboard modules</CardTitle>
          <CardDescription>
            Feature modules are being connected to the ProCare API. Pending items are marked below.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 text-sm text-slate-700">
          {role === "doctor" ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 p-3">
              <span>Doctor overview, appointments, calendar, availability and consultations</span>
              <Button asChild size="sm">
                <Link href="/dashboard/doctor">Open doctor dashboard</Link>
              </Button>
            </div>
          ) : null}
          {role === "operator" ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 p-3">
              <span>Facility dashboard, change requests and analytics</span>
              <Button asChild size="sm">
                <Link href="/dashboard/operator/facilities">Open facilities</Link>
              </Button>
            </div>
          ) : null}
          {role === "admin" ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 p-3">
              <span>Facility management, operator/doctor assignment and change requests</span>
              <Button asChild size="sm">
                <Link href="/dashboard/admin/facilities">Open facility management</Link>
              </Button>
            </div>
          ) : null}
          <p className="text-slate-500">
            Appointments, schedules, consultations and profile modules are pending implementation.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

/** শেষ ৬ মাসের appointment count (startAt ভিত্তিক) — শুধু প্রকৃত ডেটা। */
function buildMonthlyActivity(appointments: Array<{ startAt: string }>) {
  const now = new Date();
  const months: Array<{ key: string; label: string; count: number }> = [];
  for (let offset = 5; offset >= 0; offset -= 1) {
    const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - offset, 1));
    months.push({
      key: `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`,
      label: new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", month: "short" }).format(date),
      count: 0,
    });
  }
  for (const appointment of appointments) {
    const date = new Date(appointment.startAt);
    if (Number.isNaN(date.getTime())) continue;
    const key = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
    const bucket = months.find((month) => month.key === key);
    if (bucket) bucket.count += 1;
  }
  return months;
}

function PatientOverview({ name }: { name: string }) {
  const appointmentsQuery = useQuery({
    queryKey: ["patient-appointments", "overview"],
    queryFn: () => appointmentsApi.mine({ limit: 50 }),
  });
  const paymentsQuery = useQuery({
    queryKey: ["patient-payments", "overview"],
    queryFn: () => paymentsApi.me({ limit: 50 }),
  });
  const consultationsQuery = useQuery({
    queryKey: ["patient-consultations", "overview"],
    queryFn: () => consultationsApi.history({ limit: 3 }),
  });
  const notificationsQuery = useQuery({
    queryKey: ["patient-notifications", "overview"],
    queryFn: () => notificationsApi.list({ limit: 3 }),
    retry: false,
  });
  const wishlistQuery = useQuery({
    queryKey: ["patient-wishlist", "overview"],
    queryFn: () => wishlistApi.list({ limit: 3 }),
    retry: false,
  });
  // Hook সবসময় একই ক্রমে চলতে হবে — early return-এর আগেই ডাকা হয়েছে।
  const now = useNow();

  const isLoading =
    appointmentsQuery.isLoading || paymentsQuery.isLoading || consultationsQuery.isLoading;

  if (isLoading) {
    return (
      <div className="flex flex-col gap-6">
        <Skeleton className="h-40 w-full rounded-xl" />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Skeleton className="h-28 rounded-xl" />
          <Skeleton className="h-28 rounded-xl" />
          <Skeleton className="h-28 rounded-xl" />
          <Skeleton className="h-28 rounded-xl" />
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Skeleton className="h-56 rounded-xl lg:col-span-7" />
          <Skeleton className="h-56 rounded-xl lg:col-span-5" />
        </div>
      </div>
    );
  }

  if (appointmentsQuery.isError) {
    return (
      <ErrorState
        message={getApiErrorMessage(appointmentsQuery.error)}
        onRetry={() => void appointmentsQuery.refetch()}
      />
    );
  }

  const appointments = appointmentsQuery.data?.data ?? [];
  const payments = paymentsQuery.data?.data ?? [];
  const consultations = consultationsQuery.data?.data ?? [];
  const notifications = notificationsQuery.data?.data ?? [];
  const savedDoctors = wishlistQuery.data?.data ?? [];

  const upcoming = appointments
    .filter(
      (appointment) =>
        ["pending", "confirmed", "in_progress"].includes(appointment.status) &&
        new Date(appointment.startAt).getTime() >= now,
    )
    .sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime());
  const completed = appointments.filter((appointment) => appointment.status === "completed");
  const nextAppointment = upcoming[0] ?? null;

  const verifiedPaidTotal = payments
    .filter((payment) => payment.paymentStatus === "paid")
    .reduce((sum, payment) => sum + payment.amount, 0);
  const verifiedPaidCount = payments.filter((payment) => payment.paymentStatus === "paid").length;

  const monthly = buildMonthlyActivity(appointments);
  const maxMonthly = Math.max(1, ...monthly.map((month) => month.count));

  const greeting = (() => {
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
  })();

  return (
    <div className="flex flex-col gap-6">
      {/* Welcome banner */}
      <section className="flex flex-col gap-4 overflow-hidden rounded-xl bg-midnight-navy p-6 text-on-navy lg:flex-row lg:items-center lg:justify-between lg:p-8">
        <div className="flex max-w-xl flex-col gap-1.5">
          <span className="font-sans text-label-md uppercase tracking-wider text-mint-accent">
            Welcome Back • Dhaka, Bangladesh
          </span>
          <h1 className="font-display text-headline-lg-mobile text-on-navy lg:text-headline-lg">
            {greeting}, {name}
          </h1>
          <p className="font-sans text-body-md text-navy-muted">
            {nextAppointment
              ? `You have ${upcoming.length} upcoming ${upcoming.length === 1 ? "visit" : "visits"}. Next: ${nextAppointment.doctorName} on ${formatLocalDate(nextAppointment.localDate, { weekday: true })} at ${formatSlotTime(nextAppointment.start)}.`
              : "You have no upcoming appointments. Find a verified specialist and book your next consultation."}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-3">
          <Link
            href="/doctors"
            className="inline-flex items-center gap-2 rounded-full border border-mint-accent/30 bg-deep-teal px-5 py-3 font-sans text-label-lg text-on-primary transition-colors hover:bg-primary"
          >
            <CalendarPlus className="h-4 w-4" aria-hidden="true" />
            <span>Book Appointment</span>
          </Link>
          <Link
            href="/dashboard/consultations"
            className="inline-flex items-center gap-2 rounded-full border border-on-navy/15 bg-navy-elevated px-5 py-3 font-sans text-label-lg text-on-navy transition-colors hover:bg-navy-elevated/80"
          >
            <Sparkles className="h-4 w-4 text-mint-accent" aria-hidden="true" />
            <span>My Consultations</span>
          </Link>
        </div>
      </section>

      {/* KPI cards */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <div className="flex flex-col gap-1 rounded-xl border border-outline bg-surface p-4 lg:p-5">
          <div className="flex items-center justify-between">
            <span className="font-sans text-label-md text-on-surface-variant">Upcoming Visits</span>
            <CalendarClock className="h-4 w-4 text-deep-teal" aria-hidden="true" />
          </div>
          <span className="font-display text-headline-md tabular-nums text-on-surface lg:text-headline-lg">
            {upcoming.length}
          </span>
          <span className="font-sans text-body-sm text-deep-teal">
            {nextAppointment
              ? `Next: ${formatLocalDate(nextAppointment.localDate)} ${formatSlotTime(nextAppointment.start)}`
              : "No upcoming visit"}
          </span>
        </div>

        <div className="flex flex-col gap-1 rounded-xl border border-outline bg-surface p-4 lg:p-5">
          <div className="flex items-center justify-between">
            <span className="font-sans text-label-md text-on-surface-variant">Completed Visits</span>
            <CheckCircle2 className="h-4 w-4 text-primary" aria-hidden="true" />
          </div>
          <span className="font-display text-headline-md tabular-nums text-on-surface lg:text-headline-lg">
            {completed.length}
          </span>
          <span className="font-sans text-body-sm text-on-surface-variant">
            {completed.length === 0 ? "No completed visits yet" : "Across your facilities"}
          </span>
        </div>

        <div className="flex flex-col gap-1 rounded-xl border border-outline bg-surface p-4 lg:p-5">
          <div className="flex items-center justify-between">
            <span className="font-sans text-label-md text-on-surface-variant">Saved Doctors</span>
            <Heart className="h-4 w-4 text-deep-teal" aria-hidden="true" />
          </div>
          <span className="font-display text-headline-md tabular-nums text-on-surface lg:text-headline-lg">
            {wishlistQuery.data?.total ?? 0}
          </span>
          <span className="font-sans text-body-sm text-on-surface-variant">
            {wishlistQuery.isError ? "Unavailable" : "In your saved list"}
          </span>
        </div>

        <div className="flex flex-col gap-1 rounded-xl border border-outline bg-surface p-4 lg:p-5">
          <div className="flex items-center justify-between">
            <span className="font-sans text-label-md text-on-surface-variant">Verified Payments</span>
            <ShieldCheck className="h-4 w-4 text-deep-teal" aria-hidden="true" />
          </div>
          <span className="font-display text-headline-md tabular-nums text-deep-teal lg:text-headline-lg">
            {formatCurrency(verifiedPaidTotal)}
          </span>
          <span className="font-sans text-body-sm text-on-surface-variant">
            {verifiedPaidCount} SSLCommerz verified
          </span>
        </div>
      </section>

      {/* Next appointment + activity */}
      <section className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
        <div className="flex flex-col justify-between gap-4 rounded-xl border border-outline bg-surface p-5 lg:col-span-7 lg:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-sans text-label-md uppercase tracking-wider text-primary">
              Next Scheduled Appointment
            </span>
            {nextAppointment ? (
              <PatientStatusPill
                label={getAppointmentStatusLabel(nextAppointment.status)}
                tone={appointmentTone(nextAppointment.status)}
              />
            ) : null}
          </div>

          {nextAppointment ? (
            <>
              <div className="flex items-center gap-4">
                <PatientAvatar name={nextAppointment.doctorName} size="lg" />
                <div className="flex min-w-0 flex-col gap-1">
                  <h2 className="font-display text-headline-md text-on-surface">
                    {nextAppointment.doctorName}
                  </h2>
                  <span className="font-sans text-body-md text-on-surface-variant">
                    {nextAppointment.clinic}
                  </span>
                  <span className="font-sans text-label-lg tabular-nums text-deep-teal">
                    {formatLocalDate(nextAppointment.localDate, { weekday: true, year: true })} •{" "}
                    {formatSlotTime(nextAppointment.start)} BST • Ref:{" "}
                    {nextAppointment.bookingReference}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-outline pt-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/dashboard/appointments/${nextAppointment.id}`}
                    className="rounded-full bg-deep-teal px-5 py-2.5 font-sans text-label-lg text-on-primary transition-colors hover:bg-primary"
                  >
                    View Details
                  </Link>
                  <Link
                    href={`/dashboard/appointments/${nextAppointment.id}/reschedule`}
                    className="rounded-full border border-outline px-5 py-2.5 font-sans text-label-lg text-on-surface transition-colors hover:bg-surface-container"
                  >
                    Reschedule
                  </Link>
                </div>
                <span className="font-display text-title-md tabular-nums text-deep-teal">
                  {formatCurrency(nextAppointment.fee)}
                </span>
              </div>
            </>
          ) : (
            <EmptyState
              title="No upcoming appointments"
              description="Book a consultation with a verified specialist to see it here."
              action={
                <Link
                  href="/doctors"
                  className="mt-2 rounded-full bg-deep-teal px-5 py-2.5 font-sans text-label-lg text-on-primary"
                >
                  Find a Doctor
                </Link>
              }
            />
          )}
        </div>

        {/* Booking activity chart — real appointment counts */}
        <div className="flex flex-col justify-between gap-4 rounded-xl border border-outline bg-surface p-5 lg:col-span-5 lg:p-6">
          <div className="flex items-center justify-between">
            <div className="flex flex-col">
              <h2 className="font-display text-title-lg text-on-surface">Booking Activity</h2>
              <span className="font-sans text-body-sm text-on-surface-variant">
                Appointments by month (last 6 months)
              </span>
            </div>
            <span className="font-sans text-label-md tabular-nums text-deep-teal">
              {appointments.length} Total
            </span>
          </div>

          <div className="grid h-32 grid-cols-6 items-end gap-2 pt-4">
            {monthly.map((month) => {
              const heightPercent = Math.round((month.count / maxMonthly) * 100);
              return (
                <div key={month.key} className="flex h-full flex-col items-center justify-end gap-1">
                  <div
                    className={`w-full rounded-t-md ${
                      month.count > 0 ? "bg-deep-teal" : "bg-surface-container"
                    }`}
                    style={{ height: `${Math.max(8, heightPercent)}%` }}
                    title={`${month.label}: ${month.count}`}
                  />
                  <span className="font-sans text-body-sm text-on-surface-variant">
                    {month.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Notifications + saved doctors + quick access */}
      <section className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
        <div className="flex flex-col gap-4 rounded-xl border border-outline bg-surface p-5 lg:col-span-4 lg:p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-title-lg text-on-surface">Notifications</h2>
            <span className="font-sans text-label-md text-on-surface-variant">
              {notificationsQuery.data?.total ?? 0} total
            </span>
          </div>
          {notificationsQuery.isLoading ? (
            <Skeleton className="h-24 w-full" />
          ) : notificationsQuery.isError ? (
            <p className="font-sans text-body-sm text-on-surface-variant">
              Notifications are unavailable right now.
            </p>
          ) : notifications.length === 0 ? (
            <p className="font-sans text-body-sm text-on-surface-variant">No notifications yet.</p>
          ) : (
            <div className="flex flex-col gap-2">
              {notifications.map((notification) => (
                <div
                  key={notification.id}
                  className={`flex flex-col gap-0.5 rounded-lg border border-outline p-3 ${
                    notification.isRead ? "bg-background" : "bg-soft-mint"
                  }`}
                >
                  <span className="font-sans text-label-md text-deep-teal">
                    {notification.title}
                  </span>
                  <span className="font-sans text-body-sm text-on-surface-variant">
                    {notification.message}
                  </span>
                  <span className="font-sans text-label-sm tabular-nums text-on-surface-variant">
                    {formatDhakaDateTime(notification.createdAt)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-col gap-4 rounded-xl border border-outline bg-surface p-5 lg:col-span-5 lg:p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-title-lg text-on-surface">Saved Doctors</h2>
            <Link href="/doctors" className="font-sans text-label-md text-deep-teal">
              Find more
            </Link>
          </div>
          {wishlistQuery.isLoading ? (
            <Skeleton className="h-24 w-full" />
          ) : wishlistQuery.isError ? (
            <p className="font-sans text-body-sm text-on-surface-variant">
              Saved doctors are unavailable right now.
            </p>
          ) : savedDoctors.length === 0 ? (
            <p className="font-sans text-body-sm text-on-surface-variant">
              You have not saved any doctors yet.
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              {savedDoctors.map((doctor) => (
                <div
                  key={doctor.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-outline bg-background p-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <PatientAvatar name={doctor.name} avatarUrl={doctor.avatarUrl} size="sm" />
                    <div className="flex min-w-0 flex-col">
                      <span className="truncate font-display text-title-md text-on-surface">
                        {doctor.name}
                      </span>
                      <span className="truncate font-sans text-body-sm text-on-surface-variant">
                        {doctor.specialty} • {formatCurrency(doctor.consultationFee)}
                      </span>
                    </div>
                  </div>
                  <Link
                    href={`/doctors/${doctor.id}/book`}
                    className="shrink-0 rounded-full bg-soft-mint px-4 py-1.5 font-sans text-label-md text-deep-teal"
                  >
                    Book
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-5 lg:col-span-3 lg:p-6">
          <h2 className="font-display text-title-lg text-on-surface">Quick Access</h2>
          <Link
            href="/dashboard/appointments"
            className="flex items-center justify-between rounded-lg border border-outline bg-background p-3 transition-colors hover:border-primary"
          >
            <span className="flex items-center gap-2 font-sans text-label-md text-on-surface">
              <CalendarClock className="h-4 w-4 text-deep-teal" aria-hidden="true" />
              My Appointments
            </span>
            <ArrowRight className="h-4 w-4 text-on-surface-variant" aria-hidden="true" />
          </Link>
          <Link
            href="/dashboard/consultations"
            className="flex items-center justify-between rounded-lg border border-outline bg-background p-3 transition-colors hover:border-primary"
          >
            <span className="flex items-center gap-2 font-sans text-label-md text-on-surface">
              <Stethoscope className="h-4 w-4 text-deep-teal" aria-hidden="true" />
              Consultations
            </span>
            <ArrowRight className="h-4 w-4 text-on-surface-variant" aria-hidden="true" />
          </Link>
          <Link
            href="/dashboard/payments"
            className="flex items-center justify-between rounded-lg border border-outline bg-background p-3 transition-colors hover:border-primary"
          >
            <span className="flex items-center gap-2 font-sans text-label-md text-on-surface">
              <Receipt className="h-4 w-4 text-deep-teal" aria-hidden="true" />
              Payments &amp; Receipts
            </span>
            <ArrowRight className="h-4 w-4 text-on-surface-variant" aria-hidden="true" />
          </Link>
        </div>
      </section>

      {/* Recent consultations + recent payments */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="flex flex-col gap-4 rounded-xl border border-outline bg-surface p-5 lg:p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-title-lg text-on-surface">Recent Consultations</h2>
            <Link href="/dashboard/consultations" className="font-sans text-label-md text-deep-teal">
              View all
            </Link>
          </div>
          {consultationsQuery.isLoading ? (
            <Skeleton className="h-24 w-full" />
          ) : consultationsQuery.isError ? (
            <p className="font-sans text-body-sm text-on-surface-variant">
              Consultation history is unavailable right now.
            </p>
          ) : consultations.length === 0 ? (
            <p className="font-sans text-body-sm text-on-surface-variant">
              No completed consultations yet.
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              {consultations.map((consultation) => (
                <div
                  key={consultation.consultationId}
                  className="flex flex-col gap-0.5 rounded-lg border border-outline bg-background p-3"
                >
                  <span className="font-display text-title-md text-on-surface">
                    {consultation.doctorName}
                  </span>
                  <span className="font-sans text-body-sm text-on-surface-variant">
                    {consultation.clinic} • {formatDhakaDateTime(consultation.date)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-col gap-4 rounded-xl border border-outline bg-surface p-5 lg:p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-title-lg text-on-surface">Recent Payments</h2>
            <Link href="/dashboard/payments" className="font-sans text-label-md text-deep-teal">
              View all
            </Link>
          </div>
          {paymentsQuery.isLoading ? (
            <Skeleton className="h-24 w-full" />
          ) : paymentsQuery.isError ? (
            <p className="font-sans text-body-sm text-on-surface-variant">
              Payment history is unavailable right now.
            </p>
          ) : payments.length === 0 ? (
            <p className="font-sans text-body-sm text-on-surface-variant">
              No payment activity yet.
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              {payments.slice(0, 3).map((payment) => {
                const appointment = appointments.find((item) => item.id === payment.appointmentId);
                return (
                  <div
                    key={payment.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-outline bg-background p-3"
                  >
                    <div className="flex min-w-0 flex-col">
                      <span className="truncate font-display text-title-md text-on-surface">
                        {appointment?.doctorName ?? payment.bookingReference}
                      </span>
                      <span className="truncate font-sans text-body-sm tabular-nums text-on-surface-variant">
                        {payment.tranId} • {formatDhakaDateTime(payment.createdAt)}
                      </span>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <span className="font-display text-title-md tabular-nums text-on-surface">
                        {formatCurrency(payment.amount, payment.currency)}
                      </span>
                      <PatientStatusPill
                        label={getPaymentStatusLabel(payment.paymentStatus)}
                        tone={paymentTone(payment.paymentStatus)}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  if (!user) return null;

  if (user.role === "user") {
    return <PatientOverview name={user.name} />;
  }

  return <NonPatientOverview role={user.role} name={user.name} />;
}
