"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { AdminDashboardShell } from "@/components/admin/admin-dashboard-shell";
import { DoctorDashboardShell } from "@/components/doctor/doctor-dashboard-shell";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { OperatorDashboardShell } from "@/components/operator/operator-dashboard-shell";
import { PatientDashboardShell } from "@/components/patient/patient-dashboard-shell";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth/session";

/** Patient route → পেজের শিরোনাম (breadcrumb ও mobile header-এর জন্য)। */
const PATIENT_ROUTE_TITLES: Array<{ prefix: string; title: string }> = [
  { prefix: "/dashboard/appointments", title: "My Appointments" },
  { prefix: "/dashboard/consultations", title: "My Consultations" },
  { prefix: "/dashboard/payments", title: "Payments & Receipts" },
  { prefix: "/dashboard/medical-records", title: "Medical Records" },
  { prefix: "/dashboard/saved-doctors", title: "Saved Doctors" },
  { prefix: "/dashboard/notifications", title: "Notifications" },
  { prefix: "/dashboard/support", title: "Support Center" },
  { prefix: "/dashboard/profile", title: "My Profile" },
  { prefix: "/dashboard/settings", title: "Account & Security" },
  { prefix: "/dashboard/ai-assistant", title: "AI Healthcare Assistant" },
];

/** Doctor route → পেজের শিরোনাম। */
const DOCTOR_ROUTE_TITLES: Array<{ prefix: string; title: string }> = [
  { prefix: "/dashboard/doctor/appointments", title: "Appointments" },
  { prefix: "/dashboard/doctor/calendar", title: "Schedule Calendar" },
  { prefix: "/dashboard/doctor/availability", title: "Availability & Time Slots" },
  { prefix: "/dashboard/doctor/consultations", title: "Consultations" },
  { prefix: "/dashboard/doctor/patients", title: "Patients" },
  { prefix: "/dashboard/doctor/facilities", title: "Facilities & Chambers" },
  { prefix: "/dashboard/doctor/earnings", title: "Earnings & Payments" },
  { prefix: "/dashboard/doctor/analytics", title: "Analytics & Reports" },
  { prefix: "/dashboard/doctor/reviews", title: "Reviews & Ratings" },
  { prefix: "/dashboard/doctor/notifications", title: "Notifications" },
  { prefix: "/dashboard/doctor/profile", title: "Professional Profile" },
  { prefix: "/dashboard/doctor/settings", title: "Account & Security" },
];

/** Operator route → পেজের শিরোনাম। */
const OPERATOR_ROUTE_TITLES: Array<{ prefix: string; title: string }> = [
  { prefix: "/dashboard/operator/facilities", title: "My Facilities" },
  { prefix: "/dashboard/operator/doctors", title: "Affiliated Doctors" },
  { prefix: "/dashboard/operator/departments", title: "Departments" },
  { prefix: "/dashboard/operator/appointments", title: "Appointments" },
  { prefix: "/dashboard/operator/schedule", title: "Schedule & Availability" },
  { prefix: "/dashboard/operator/payments", title: "Payments & Revenue" },
  { prefix: "/dashboard/operator/analytics", title: "Analytics & Reports" },
  { prefix: "/dashboard/operator/change-requests", title: "Change Requests" },
  { prefix: "/dashboard/operator/notifications", title: "Notifications" },
  { prefix: "/dashboard/operator/settings", title: "Profile & Settings" },
];

/** Admin route → পেজের শিরোনাম (specific prefix আগে রাখি)। */
const ADMIN_ROUTE_TITLES: Array<{ prefix: string; title: string }> = [
  { prefix: "/dashboard/admin/patients", title: "Patient Management" },
  { prefix: "/dashboard/admin/doctors/verification", title: "Doctor Approval Center" },
  { prefix: "/dashboard/admin/doctors", title: "Doctor Management" },
  { prefix: "/dashboard/admin/operators", title: "Facility Operator Management" },
  { prefix: "/dashboard/admin/facilities/new", title: "Create Facility" },
  { prefix: "/dashboard/admin/facilities", title: "Healthcare Facilities" },
  { prefix: "/dashboard/admin/departments", title: "Departments & Specialties" },
  { prefix: "/dashboard/admin/appointments", title: "Appointment Management" },
  { prefix: "/dashboard/admin/change-requests", title: "Facility Change Requests" },
  { prefix: "/dashboard/admin/payments", title: "Payments & Transactions" },
  { prefix: "/dashboard/admin/finance", title: "Financial Management" },
  { prefix: "/dashboard/admin/analytics", title: "Platform Analytics & Reports" },
  { prefix: "/dashboard/admin/reviews", title: "Reviews & Moderation" },
  { prefix: "/dashboard/admin/support-tickets", title: "Support Management" },
  { prefix: "/dashboard/admin/homepage-management", title: "Homepage Management" },
  { prefix: "/dashboard/admin/ai-management", title: "AI Management" },
  { prefix: "/dashboard/admin/notifications", title: "Notifications" },
  { prefix: "/dashboard/admin/audit-logs", title: "Audit Logs" },
  { prefix: "/dashboard/admin/system-health", title: "System Health" },
  { prefix: "/dashboard/admin/storage", title: "Storage Management" },
  { prefix: "/dashboard/admin/settings", title: "Platform Settings" },
  { prefix: "/dashboard/admin/profile", title: "Admin Profile" },
];

function resolveTitle(
  pathname: string,
  routes: Array<{ prefix: string; title: string }> = PATIENT_ROUTE_TITLES,
  fallback = "Overview",
): string {
  const match = routes.find((entry) => pathname.startsWith(entry.prefix));
  return match?.title ?? fallback;
}

/**
 * Dashboard layout dispatcher:
 * - role "user" → Stitch patient portal shell (sidebar, header, mobile nav)।
 * - অন্যান্য role → আগের DashboardShell অপরিবর্তিত।
 * - patient route-এ non-patient role এলে access denied দেখাই (backend-ও 403 দেয়)।
 */
export function PatientDashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-body-sm text-secondary-text" role="status">
        Checking your session…
      </div>
    );
  }

  if (!user) {
    return <DashboardShell>{children}</DashboardShell>;
  }

  const isDoctorRoute = pathname.startsWith("/dashboard/doctor");
  const isOperatorRoute = pathname.startsWith("/dashboard/operator");
  const isAdminRoute = pathname.startsWith("/dashboard/admin");

  if (user.role === "admin") {
    if (isAdminRoute) {
      return (
        <AdminDashboardShell title={resolveTitle(pathname, ADMIN_ROUTE_TITLES)}>
          {children}
        </AdminDashboardShell>
      );
    }
    // Admin role patient/doctor/operator-only route-এ গেলে access denied।
    const isPatientRoute = PATIENT_ROUTE_TITLES.some((entry) => pathname.startsWith(entry.prefix));
    if (isPatientRoute || isDoctorRoute || isOperatorRoute) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center">
          <h1 className="font-display text-headline-md text-on-surface">Admin access only</h1>
          <p className="max-w-md font-sans text-body-md text-on-surface-variant">
            This section is available to patient, doctor or operator accounts. Your account role is
            a platform administrator.
          </p>
          <Button asChild>
            <Link href="/dashboard/admin">Back to admin dashboard</Link>
          </Button>
        </div>
      );
    }
    return <DashboardShell>{children}</DashboardShell>;
  }

  if (user.role === "user") {
    return <PatientDashboardShell title={resolveTitle(pathname)}>{children}</PatientDashboardShell>;
  }

  if (user.role === "operator") {
    if (isOperatorRoute) {
      return (
        <OperatorDashboardShell title={resolveTitle(pathname, OPERATOR_ROUTE_TITLES)}>
          {children}
        </OperatorDashboardShell>
      );
    }
    // Operator role patient/doctor-only route-এ গেলে access denied।
    const isPatientRoute = PATIENT_ROUTE_TITLES.some((entry) => pathname.startsWith(entry.prefix));
    if (isPatientRoute || isDoctorRoute) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center">
          <h1 className="font-display text-headline-md text-on-surface">Operator access only</h1>
          <p className="max-w-md font-sans text-body-md text-on-surface-variant">
            This section is available to patient or doctor accounts. Your account role is a facility
            operator.
          </p>
          <Button asChild>
            <Link href="/dashboard/operator">Back to operator dashboard</Link>
          </Button>
        </div>
      );
    }
    return <DashboardShell>{children}</DashboardShell>;
  }

  if (user.role === "doctor") {
    if (isDoctorRoute) {
      return (
        <DoctorDashboardShell title={resolveTitle(pathname, DOCTOR_ROUTE_TITLES)}>
          {children}
        </DoctorDashboardShell>
      );
    }
    // Doctor role patient-only route-এ গেলে access denied।
    const isPatientRoute = PATIENT_ROUTE_TITLES.some((entry) => pathname.startsWith(entry.prefix));
    if (isPatientRoute) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center">
          <h1 className="font-display text-headline-md text-on-surface">Doctor access only</h1>
          <p className="max-w-md font-sans text-body-md text-on-surface-variant">
            This section is available to patient accounts. Your account role is a doctor.
          </p>
          <Button asChild>
            <Link href="/dashboard/doctor">Back to doctor dashboard</Link>
          </Button>
        </div>
      );
    }
    return <DashboardShell>{children}</DashboardShell>;
  }

  // Non-patient role: patient-only route হলে স্পষ্ট access denied।
  const isPatientRoute = PATIENT_ROUTE_TITLES.some((entry) => pathname.startsWith(entry.prefix));
  if (isPatientRoute) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center">
        <h1 className="font-display text-headline-md text-on-surface">Patient access only</h1>
        <p className="max-w-md font-sans text-body-md text-on-surface-variant">
          This section is available to patient accounts. Your account role is not a patient.
        </p>
        <Button asChild>
          <Link href="/dashboard">Back to dashboard</Link>
        </Button>
      </div>
    );
  }

  // Doctor-only route-এ non-doctor role এলে access denied।
  if (isDoctorRoute) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center">
        <h1 className="font-display text-headline-md text-on-surface">Doctor access only</h1>
        <p className="max-w-md font-sans text-body-md text-on-surface-variant">
          This section is available to doctor accounts. Your account role is not a doctor.
        </p>
        <Button asChild>
          <Link href="/dashboard">Back to dashboard</Link>
        </Button>
      </div>
    );
  }

  // Operator-only route-এ non-operator role এলে access denied।
  if (isOperatorRoute) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center">
        <h1 className="font-display text-headline-md text-on-surface">Operator access only</h1>
        <p className="max-w-md font-sans text-body-md text-on-surface-variant">
          This section is available to facility operator accounts. Your account role is not an
          operator.
        </p>
        <Button asChild>
          <Link href="/dashboard">Back to dashboard</Link>
        </Button>
      </div>
    );
  }

  // Admin-only route-এ non-admin role এলে access denied।
  if (isAdminRoute) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center">
        <h1 className="font-display text-headline-md text-on-surface">Admin access only</h1>
        <p className="max-w-md font-sans text-body-md text-on-surface-variant">
          This section is available to platform administrator accounts. Your account role is not an
          admin.
        </p>
        <Button asChild>
          <Link href="/dashboard">Back to dashboard</Link>
        </Button>
      </div>
    );
  }

  return <DashboardShell>{children}</DashboardShell>;
}
