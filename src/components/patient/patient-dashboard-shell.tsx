"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  Bell,
  CalendarDays,
  ChevronRight,
  Heart,
  HeartPulse,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Menu,
  Plus,
  Receipt,
  Settings,
  Sparkles,
  Stethoscope,
  User,
  X,
} from "lucide-react";

import { useAuth } from "@/lib/auth/session";
import { notificationsApi } from "@/lib/api/patient";
import { usersApi } from "@/lib/api/users";
import { isOptimizableImage } from "@/lib/media";

interface PatientNavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean | "true" }>;
  /** true হলে এখনো implement হয়নি — disabled দেখাই, ভুয়া লিংক নয়। */
  proposed?: boolean;
}

const PATIENT_NAV: PatientNavItem[] = [
  { label: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { label: "My Appointments", href: "/dashboard/appointments", icon: CalendarDays },
  { label: "Consultations", href: "/dashboard/consultations", icon: Stethoscope },
  { label: "Medical Records", href: "/dashboard/medical-records", icon: Heart },
  { label: "Payments & Receipts", href: "/dashboard/payments", icon: Receipt },
  { label: "Saved Doctors", href: "/dashboard/saved-doctors", icon: Heart },
  { label: "Notifications", href: "/dashboard/notifications", icon: Bell },
  { label: "AI Healthcare Assistant", href: "/dashboard/ai-assistant", icon: Sparkles },
  { label: "Support Center", href: "/dashboard/support", icon: LifeBuoy },
  { label: "My Profile", href: "/dashboard/profile", icon: User },
  { label: "Settings", href: "/dashboard/settings", icon: Settings },
];

const MOBILE_BOTTOM_NAV: PatientNavItem[] = [
  { label: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { label: "Visits", href: "/dashboard/appointments", icon: CalendarDays },
  { label: "Saved", href: "/dashboard/saved-doctors", icon: Heart },
  { label: "Profile", href: "/dashboard/profile", icon: User },
];

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "P";
  return parts
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

/**
 * Patient dashboard shell — Stitch patient portal sidebar, header, mobile drawer ও bottom nav।
 * শুধু role "user" এর জন্য; অন্যান্য role আগের DashboardShell ব্যবহার করে।
 */
export function PatientDashboardShell({
  children,
  title,
}: {
  children: React.ReactNode;
  title: string;
}) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();

  const unreadQuery = useQuery({
    queryKey: ["notifications-unread-count"],
    queryFn: () => notificationsApi.unreadCount(),
    enabled: Boolean(user),
    retry: false,
  });
  const unreadCount = unreadQuery.data?.count ?? 0;

  // Profile avatar/name header-এ দেখাই; profile update হলে query invalidate করে refresh হয়।
  const profileQuery = useQuery({
    queryKey: ["user-profile"],
    queryFn: () => usersApi.profile(),
    enabled: Boolean(user),
    retry: false,
  });
  const avatarUrl = profileQuery.data?.data.avatarUrl ?? user?.image ?? null;
  const displayName = profileQuery.data?.data.name ?? user?.name ?? "";

  if (!user) return null;

  const isActive = (href: string) =>
    href === "/dashboard" ? pathname === "/dashboard" : pathname.startsWith(href);

  const navLink = (item: PatientNavItem, onNavigate?: () => void) => {
    const Icon = item.icon;
    const active = isActive(item.href);
    if (item.proposed) {
      return (
        <span
          key={item.href}
          aria-disabled="true"
          title="Coming in a later phase"
          className="flex cursor-not-allowed items-center justify-between rounded-lg px-4 py-2.5 font-sans text-label-lg text-on-surface-variant/60"
        >
          <span className="flex items-center gap-2">
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{item.label}</span>
          </span>
          <span className="rounded bg-surface-container px-1.5 py-0.5 font-sans text-label-sm text-on-surface-variant">
            Soon
          </span>
        </span>
      );
    }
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
        aria-label="Patient dashboard sidebar"
      >
        <div className="flex flex-col gap-4 p-4">
          <Link href="/" className="flex items-center gap-2 px-2 py-1">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-deep-teal text-on-primary">
              <HeartPulse className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="flex flex-col">
              <span className="font-display text-title-md text-on-surface">ProCare</span>
              <span className="font-sans text-body-sm text-on-surface-variant">Patient Portal</span>
            </span>
          </Link>

          <nav aria-label="Patient dashboard navigation" className="flex flex-col gap-1">
            {PATIENT_NAV.map((item) => navLink(item))}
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
            <span className="font-sans text-body-sm">Patient Portal</span>
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
            <span className="font-sans text-label-lg text-on-surface">{title}</span>
          </nav>

          <div className="flex items-center gap-4">
            <Link
              href="/doctors"
              className="inline-flex items-center gap-1.5 rounded-full bg-deep-teal px-4 py-2 font-sans text-label-lg text-on-primary transition-colors hover:bg-primary"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Book Appointment</span>
            </Link>

            <Link
              href="/dashboard/notifications"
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
                <span className="font-sans text-body-sm text-on-surface-variant">Patient</span>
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
              href="/dashboard/notifications"
              aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ""}`}
              className="relative rounded-full border border-outline bg-surface p-2 text-on-surface"
            >
              <Bell className="h-4 w-4" aria-hidden="true" />
              {unreadCount > 0 ? (
                <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-error" />
              ) : null}
            </Link>
            <Link
              href="/doctors"
              className="rounded-full bg-deep-teal px-4 py-1.5 font-sans text-label-md text-on-primary"
            >
              Book
            </Link>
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
              className="relative z-10 flex w-72 max-w-full flex-col justify-between border-r border-outline bg-surface p-4"
              aria-label="Mobile patient navigation"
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
                <nav aria-label="Mobile patient navigation" className="flex flex-col gap-1">
                  {PATIENT_NAV.map((item) => navLink(item, () => setDrawerOpen(false)))}
                </nav>
              </div>
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  void logout();
                }}
                className="flex items-center gap-2 border-t border-outline px-4 pt-4 pb-2 font-sans text-label-lg text-error"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>Logout</span>
              </button>
            </aside>
          </div>
        ) : null}

        <main className="flex-1 px-4 pb-24 pt-4 lg:px-6 lg:pb-8 lg:pt-6">
          <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">{children}</div>
        </main>

        {/* Mobile bottom nav */}
        <nav
          aria-label="Mobile bottom navigation"
          className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-outline bg-surface/95 px-2 py-2 backdrop-blur-md lg:hidden"
        >
          {MOBILE_BOTTOM_NAV.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            if (item.proposed) {
              return (
                <span
                  key={item.href}
                  aria-disabled="true"
                  className="flex cursor-not-allowed flex-col items-center gap-1 text-on-surface-variant/50"
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                  <span className="font-sans text-label-sm">{item.label}</span>
                </span>
              );
            }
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
