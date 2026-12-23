import type { UserRole } from "@/lib/api/types";

/** Backend-এর প্রকৃত role — নতুন role যোগ করা হয়নি। */
export const ROLE_LABELS: Record<UserRole, string> = {
  user: "Patient",
  doctor: "Doctor",
  operator: "Operator",
  admin: "Admin",
};

export interface NavItem {
  label: string;
  href: string;
  roles: UserRole[];
}

/** Role-based dashboard navigation configuration। */
export const DASHBOARD_NAV: NavItem[] = [
  { label: "Overview", href: "/dashboard", roles: ["user", "doctor", "operator", "admin"] },
  { label: "Appointments", href: "/dashboard/appointments", roles: ["user"] },
  { label: "Doctor Queue", href: "/dashboard/queue", roles: ["doctor", "operator"] },
  { label: "My Schedule", href: "/dashboard/schedule", roles: ["doctor", "operator"] },
  { label: "Facilities", href: "/dashboard/operator/facilities", roles: ["operator"] },
  { label: "Facility Management", href: "/dashboard/admin/facilities", roles: ["admin"] },
  { label: "Users", href: "/dashboard/admin/users", roles: ["admin"] },
  { label: "Doctor Applications", href: "/dashboard/admin/doctor-applications", roles: ["admin"] },
];

export function getNavForRole(role: UserRole | undefined | null): NavItem[] {
  if (!role) return [];
  return DASHBOARD_NAV.filter((item) => item.roles.includes(role));
}

export function canAccessRole(role: UserRole | undefined | null, allowed: UserRole[]): boolean {
  return Boolean(role && allowed.includes(role));
}

/** Login-এর পর নিরাপদ internal redirect path যাচাই — open redirect প্রতিরোধ। */
export function getSafeRedirectPath(next: string | null | undefined, fallback = "/dashboard"): string {
  if (!next) return fallback;
  if (!next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return fallback;
  return next;
}
