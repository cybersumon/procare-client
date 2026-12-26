"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  BarChart3,
  Bell,
  Bot,
  Building2,
  CalendarDays,
  ChevronRight,
  Database,
  FileDiff,
  HeartPulse,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  ScrollText,
  Settings2,
  ShieldCheck,
  Star,
  Stethoscope,
  UserCog,
  UserRound,
  Users,
  Wallet,
  X,
} from "lucide-react";

import { notificationsApi } from "@/lib/api/patient";
import { usersApi } from "@/lib/api/users";
import { useAuth } from "@/lib/auth/session";
import { isOptimizableImage } from "@/lib/media";

interface AdminNavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean | "true" }>;
  /** এই prefix গুলো থাকলে item active নয় (nested route আলাদা item-এর)। */
  excludePrefixes?: string[];
}

interface AdminNavGroup {
  heading: string;
  items: AdminNavItem[];
}

/** শুধু implement করা destination — unimplemented route লিংক করা হয় না। */
const ADMIN_NAV_GROUPS: AdminNavGroup[] = [
  {
    heading: "Platform",
    items: [{ label: "Overview", href: "/dashboard/admin", icon: LayoutDashboard }],
  },
  {
    heading: "User Management",
    items: [
      { label: "Patients", href: "/dashboard/admin/patients", icon: Users },
      {
        label: "Doctors",
        href: "/dashboard/admin/doctors",
        icon: Stethoscope,
        excludePrefixes: ["/dashboard/admin/doctors/verification"],
      },
      {
        label: "Doctor Approvals",
        href: "/dashboard/admin/doctors/verification",
        icon: ShieldCheck,
      },
      { label: "Facility Operators", href: "/dashboard/admin/operators", icon: UserCog },
    ],
  },
  {
    heading: "Healthcare Management",
    items: [
      { label: "Healthcare Facilities", href: "/dashboard/admin/facilities", icon: Building2 },
      { label: "Departments & Specialties", href: "/dashboard/admin/departments", icon: Users },
      { label: "Appointments", href: "/dashboard/admin/appointments", icon: CalendarDays },
      { label: "Change Requests", href: "/dashboard/admin/change-requests", icon: FileDiff },
    ],
  },
  {
    heading: "Financial & Operations",
    items: [
      { label: "Payments & Transactions", href: "/dashboard/admin/payments", icon: Wallet },
      { label: "Financial Management", href: "/dashboard/admin/finance", icon: Wallet },
      { label: "Analytics & Reports", href: "/dashboard/admin/analytics", icon: BarChart3 },
      { label: "Reviews & Moderation", href: "/dashboard/admin/reviews", icon: Star },
      { label: "Support Center", href: "/dashboard/admin/support-tickets", icon: MessageSquare },
    ],
  },
  {
    heading: "Platform Management",
    items: [
      {
        label: "Homepage & Content",
        href: "/dashboard/admin/homepage-management",
        icon: HeartPulse,
      },
      { label: "AI Management", href: "/dashboard/admin/ai-management", icon: Bot },
      { label: "Notifications", href: "/dashboard/admin/notifications", icon: Bell },
      { label: "Audit Logs", href: "/dashboard/admin/audit-logs", icon: ScrollText },
      { label: "System Health", href: "/dashboard/admin/system-health", icon: Activity },
      { label: "Storage Management", href: "/dashboard/admin/storage", icon: Database },
      { label: "Platform Settings", href: "/dashboard/admin/settings", icon: Settings2 },
      { label: "My Profile", href: "/dashboard/admin/profile", icon: UserRound },
    ],
  },
];

const MOBILE_BOTTOM_NAV: AdminNavItem[] = [
  { label: "Overview", href: "/dashboard/admin", icon: LayoutDashboard },
  { label: "Patients", href: "/dashboard/admin/patients", icon: Users },
  { label: "Doctors", href: "/dashboard/admin/doctors", icon: Stethoscope },
  { label: "Facilities", href: "/dashboard/admin/facilities", icon: Building2 },
  { label: "Requests", href: "/dashboard/admin/change-requests", icon: FileDiff },
];

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "A";
  return parts
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

/**
 * Admin dashboard shell — Stitch admin control center sidebar, header, mobile drawer ও bottom nav।
 * শুধু role "admin" এর জন্য; অন্যান্য role আগের shell ব্যবহার করে।
 */
export function AdminDashboardShell({
  children,
  title,
}: {
  children: React.ReactNode;
  title: string;
}) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const pathname = usePathname();
  const { user, logout } = useAuth();

  const unreadQuery = useQuery({
    queryKey: ["notifications-unread-count"],
    queryFn: () => notificationsApi.unreadCount(),
    enabled: Boolean(user),
    retry: false,
  });
  const unreadCount = unreadQuery.data?.count ?? 0;

  const profileQuery = useQuery({
    queryKey: ["user-profile"],
    queryFn: () => usersApi.profile(),
    enabled: Boolean(user),
    retry: false,
  });
  const avatarUrl = profileQuery.data?.data.avatarUrl ?? user?.image ?? null;
  const displayName = profileQuery.data?.data.name ?? user?.name ?? "";

  if (!user) return null;

  const isActive = (item: AdminNavItem) => {
    if (item.href === "/dashboard/admin") return pathname === "/dashboard/admin";
    if (item.excludePrefixes?.some((prefix) => pathname.startsWith(prefix))) return false;
    return pathname === item.href || pathname.startsWith(`${item.href}/`);
  };

  const navLink = (item: AdminNavItem, onNavigate?: () => void) => {
    const Icon = item.icon;
    const active = isActive(item);
    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={onNavigate}
        aria-current={active ? "page" : undefined}
        className={`flex items-center justify-between rounded-lg px-4 py-2.5 font-sans text-label-lg transition-colors ${
          active
            ? "bg-deep-teal text-on-primary"
            : "text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
        }`}
      >
        <span className="flex items-center gap-2">
          <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{item.label}</span>
        </span>
      </Link>
    );
  };

  return (
    <div className="flex min-h-screen bg-background text-on-background">
      {/* Desktop sidebar */}
      <aside
        className="hidden w-64 shrink-0 flex-col justify-between border-r border-outline bg-surface lg:flex"
        aria-label="Admin dashboard sidebar"
      >
        <div className="flex flex-col gap-4 p-4">
          <Link href="/" className="flex items-center gap-2 px-2 py-1">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-deep-teal text-on-primary">
              <HeartPulse className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="flex flex-col">
              <span className="font-display text-title-md text-on-surface">ProCare</span>
              <span className="font-sans text-body-sm text-on-surface-variant">
                Admin Control Center
              </span>
            </span>
          </Link>

          <nav aria-label="Admin dashboard navigation" className="flex flex-col gap-4">
            {ADMIN_NAV_GROUPS.map((group) => (
              <div key={group.heading} className="flex flex-col gap-1">
                <span className="px-4 font-sans text-label-sm uppercase tracking-wider text-on-surface-variant">
                  {group.heading}
                </span>
                {group.items.map((item) => navLink(item))}
              </div>
            ))}
          </nav>
        </div>

        <div className="border-t border-outline p-4">
          <button
            type="button"
            onClick={() => void logout()}
            className="flex w-full items-center gap-2 rounded-lg px-4 py-2.5 font-sans text-label-lg text-error transition-colors hover:bg-error/10"
          >
            <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Main workspace */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Desktop header */}
        <header className="sticky top-0 z-30 hidden items-center justify-between gap-4 border-b border-outline bg-surface/90 px-6 py-3 backdrop-blur-md lg:flex">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-on-surface-variant">
            <span className="font-sans text-body-sm">Admin Control Center</span>
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
            <span className="font-sans text-label-lg text-on-surface">{title}</span>
          </nav>

          <div className="flex items-center gap-4">
            <span className="rounded-full border border-mint-accent bg-soft-mint px-3 py-1 font-sans text-label-md text-deep-teal">
              Platform Administrator
            </span>

            <Link
              href="/dashboard/admin/notifications"
              aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ""}`}
              className="relative rounded-full border border-outline bg-surface p-2 text-on-surface transition-colors hover:bg-surface-container"
            >
              <Bell className="h-4 w-4" aria-hidden="true" />
              {unreadCount > 0 ? (
                <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-error px-1 font-sans text-[10px] font-semibold text-white">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              ) : null}
            </Link>

            <div className="flex items-center gap-2 border-l border-outline pl-4">
              {isOptimizableImage(avatarUrl) ? (
                <span className="relative h-9 w-9 shrink-0 overflow-hidden rounded-full border border-mint-accent bg-soft-mint">
                  <Image src={avatarUrl} alt={displayName} fill sizes="36px" className="object-cover" />
                </span>
              ) : (
                <span className="flex h-9 w-9 items-center justify-center rounded-full border border-mint-accent bg-soft-mint font-display text-label-lg text-deep-teal">
                  {initialsOf(displayName)}
                </span>
              )}
              <span className="flex flex-col">
                <span className="font-sans text-label-lg text-on-surface">{displayName}</span>
                <span className="font-sans text-body-sm text-on-surface-variant">Admin</span>
              </span>
            </div>
          </div>
        </header>

        {/* Mobile header */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-outline bg-surface/95 px-4 py-2.5 backdrop-blur-md lg:hidden">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open menu"
              className="rounded-lg border border-outline bg-background p-2 text-on-surface"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>
            <span className="font-display text-title-md text-on-surface">{title}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Link
              href="/dashboard/admin/notifications"
              aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ""}`}
              className="relative rounded-full border border-outline bg-surface p-2 text-on-surface"
            >
              <Bell className="h-4 w-4" aria-hidden="true" />
              {unreadCount > 0 ? (
                <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-error" />
              ) : null}
            </Link>
            {isOptimizableImage(avatarUrl) ? (
              <span className="relative h-8 w-8 shrink-0 overflow-hidden rounded-full border border-mint-accent bg-soft-mint">
                <Image src={avatarUrl} alt={displayName} fill sizes="32px" className="object-cover" />
              </span>
            ) : (
              <span className="flex h-8 w-8 items-center justify-center rounded-full border border-mint-accent bg-soft-mint font-display text-label-md text-deep-teal">
                {initialsOf(displayName)}
              </span>
            )}
          </div>
        </header>

        {/* Mobile drawer */}
        {drawerOpen ? (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <button
              type="button"
              aria-label="Close menu"
              onClick={() => setDrawerOpen(false)}
              className="fixed inset-0 bg-midnight-navy/50"
            />
            <aside
              className="relative z-10 flex w-72 max-w-full flex-col justify-between overflow-y-auto border-r border-outline bg-surface p-4"
              aria-label="Mobile admin navigation"
            >
              <div className="flex flex-col gap-4">
                <div className="flex items-center justify-between border-b border-outline pb-3">
                  <span className="flex items-center gap-2">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-deep-teal text-on-primary">
                      <HeartPulse className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="font-display text-title-md text-on-surface">ProCare</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setDrawerOpen(false)}
                    aria-label="Close menu"
                    className="rounded-lg p-1.5 text-on-surface-variant"
                  >
                    <X className="h-5 w-5" aria-hidden="true" />
                  </button>
                </div>
                <nav aria-label="Mobile admin navigation" className="flex flex-col gap-4">
                  {ADMIN_NAV_GROUPS.map((group) => (
                    <div key={group.heading} className="flex flex-col gap-1">
                      <span className="px-4 font-sans text-label-sm uppercase tracking-wider text-on-surface-variant">
                        {group.heading}
                      </span>
                      {group.items.map((item) => navLink(item, () => setDrawerOpen(false)))}
                    </div>
                  ))}
                </nav>
              </div>
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  void logout();
                }}
                className="mt-4 flex items-center gap-2 border-t border-outline px-4 pt-4 pb-2 font-sans text-label-lg text-error"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>Logout</span>
              </button>
            </aside>
          </div>
        ) : null}

        {/*
          Mobile-এ bottom nav fixed; তাই main-এ safe-area সহ bottom padding রাখা হয়েছে
          যাতে শেষ কনটেন্ট বা action button nav-এর নিচে ঢাকা না পড়ে।
        */}
        <main className="safe-bottom-offset flex-1 px-4 pt-4 lg:px-6 lg:pb-8 lg:pt-6">
          <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">{children}</div>
        </main>

        {/* Mobile bottom nav */}
        <nav
          aria-label="Mobile bottom navigation"
          className="safe-bottom fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-outline bg-surface/95 px-2 py-2 backdrop-blur-md lg:hidden"
        >
          {MOBILE_BOTTOM_NAV.map((item) => {
            const Icon = item.icon;
            const active = isActive(item);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center gap-1 ${
                  active ? "text-deep-teal" : "text-on-surface-variant"
                }`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span className="font-sans text-label-sm">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
