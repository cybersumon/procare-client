"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  CalendarDays,
  ChevronDown,
  HeartPulse,
  LayoutDashboard,
  LogOut,
  Menu,
  UserRound,
  X,
} from "lucide-react";

import { useAuth } from "@/lib/auth/session";
import { ROLE_LABELS } from "@/lib/auth/roles";

// Homepage section anchors — যেকোনো পেজ থেকে কাজ করার জন্য "/#..." ফর্ম ব্যবহার করি।
const PUBLIC_LINKS = [
  { href: "/doctors", label: "Find Specialists" },
  { href: "/facilities", label: "Clinics & Departments" },
  { href: "/#how-it-works", label: "How It Works" },
  { href: "/dashboard/ai-assistant", label: "AI Health Assistant" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
];

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "P";
  return parts
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function PublicNavbar() {
  const [open, setOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const { user, isLoading, logout } = useAuth();

  // Dropdown-এর বাইরে click করলে বা Escape চাপলে বন্ধ হয়।
  useEffect(() => {
    if (!menuOpen) return;
    const handlePointer = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", handlePointer);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handlePointer);
      document.removeEventListener("keydown", handleKey);
    };
  }, [menuOpen]);

  return (
    <div className="pointer-events-none sticky top-0 z-50 px-4 pt-3 md:px-6 md:pt-4">
      <header className="pointer-events-auto mx-auto flex max-w-7xl items-center justify-between gap-4 rounded-full border border-outline bg-surface/90 px-4 py-2.5 shadow-soft backdrop-blur-md md:px-6">
        <Link href="/" className="flex shrink-0 items-center gap-2 text-on-surface" aria-label="ProCare home">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-deep-teal text-on-primary">
            <HeartPulse className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="font-display text-title-lg tracking-tight">ProCare</span>
        </Link>

        <nav className="hidden items-center gap-5 xl:flex" aria-label="Main navigation">
          {PUBLIC_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="whitespace-nowrap font-sans text-label-lg text-on-surface-variant transition-colors hover:text-deep-teal"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="hidden shrink-0 items-center gap-2 md:flex">
          {isLoading ? null : user ? (
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((value) => !value)}
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                className="flex items-center gap-2 rounded-full border border-outline bg-surface px-2 py-1.5 pr-3 font-sans text-label-lg text-on-surface transition-colors hover:bg-surface-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full border border-mint-accent bg-soft-mint font-display text-label-md text-deep-teal">
                  {initialsOf(user.name)}
                </span>
                <span className="hidden max-w-32 truncate lg:inline">{user.name}</span>
                <span className="hidden rounded-full bg-soft-mint px-2 py-0.5 font-sans text-label-md text-deep-teal xl:inline">
                  {ROLE_LABELS[user.role]}
                </span>
                <ChevronDown className="h-4 w-4 text-on-surface-variant" aria-hidden="true" />
              </button>

              {menuOpen ? (
                <div
                  role="menu"
                  className="absolute right-0 top-12 z-50 flex w-56 flex-col overflow-hidden rounded-xl border border-outline bg-surface p-1 shadow-elevated"
                >
                  <div className="flex flex-col gap-0.5 border-b border-outline px-3 py-2">
                    <span className="truncate font-sans text-label-lg text-on-surface">
                      {user.name}
                    </span>
                    <span className="font-sans text-label-md text-on-surface-variant">
                      {ROLE_LABELS[user.role]}
                    </span>
                  </div>
                  <Link
                    href="/dashboard"
                    role="menuitem"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2 rounded-lg px-3 py-2 font-sans text-body-sm text-on-surface hover:bg-surface-container"
                  >
                    <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
                    Dashboard
                  </Link>
                  <Link
                    href="/dashboard/appointments"
                    role="menuitem"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2 rounded-lg px-3 py-2 font-sans text-body-sm text-on-surface hover:bg-surface-container"
                  >
                    <CalendarDays className="h-4 w-4" aria-hidden="true" />
                    My Appointments
                  </Link>
                  <Link
                    href="/dashboard/profile"
                    role="menuitem"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2 rounded-lg px-3 py-2 font-sans text-body-sm text-on-surface hover:bg-surface-container"
                  >
                    <UserRound className="h-4 w-4" aria-hidden="true" />
                    Profile Settings
                  </Link>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      void logout();
                    }}
                    className="flex items-center gap-2 rounded-lg px-3 py-2 text-left font-sans text-body-sm text-error hover:bg-error/10"
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    Logout
                  </button>
                </div>
              ) : null}
            </div>
          ) : (
            <>
              <Link
                href="/login"
                className="whitespace-nowrap rounded-full px-4 py-2 font-sans text-label-lg text-on-surface transition-colors hover:bg-surface-container"
              >
                Login
              </Link>
              <Link
                href="/register"
                className="whitespace-nowrap rounded-full border border-outline bg-surface px-4 py-2 font-sans text-label-lg text-on-surface transition-colors hover:bg-surface-container"
              >
                Create Account
              </Link>
            </>
          )}
          <Link
            href="/#smart-search"
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-full bg-deep-teal px-6 py-2.5 font-sans text-label-lg text-on-primary transition-colors hover:bg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <span>Book Appointment</span>
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="flex items-center gap-1.5 md:hidden">
          <Link
            href="/#smart-search"
            className="rounded-full bg-deep-teal px-3.5 py-2 font-sans text-label-md text-on-primary"
          >
            Book
          </Link>
          <button
            type="button"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-outline bg-surface text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            aria-controls="mobile-navigation"
            onClick={() => setOpen((value) => !value)}
          >
            {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </header>

      {open ? (
        <nav
          id="mobile-navigation"
          className="pointer-events-auto mx-auto mt-2 flex max-w-7xl flex-col gap-1 rounded-lg border border-outline bg-surface p-4 shadow-card md:hidden"
          aria-label="Mobile navigation"
        >
          {PUBLIC_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="rounded-md px-2 py-2 font-sans text-label-lg text-on-surface hover:bg-surface-container"
              onClick={() => setOpen(false)}
            >
              {link.label}
            </Link>
          ))}
          <div className="mt-2 grid grid-cols-2 gap-2 border-t border-outline pt-3">
            {user ? (
              <>
                <Link
                  href="/dashboard"
                  className="rounded-full border border-outline py-2.5 text-center font-sans text-label-lg text-on-surface"
                  onClick={() => setOpen(false)}
                >
                  Dashboard
                </Link>
                <button
                  type="button"
                  className="rounded-full bg-deep-teal py-2.5 text-center font-sans text-label-lg text-on-primary"
                  onClick={() => {
                    setOpen(false);
                    void logout();
                  }}
                >
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="rounded-full border border-outline py-2.5 text-center font-sans text-label-lg text-on-surface"
                  onClick={() => setOpen(false)}
                >
                  Login
                </Link>
                <Link
                  href="/register"
                  className="rounded-full bg-deep-teal py-2.5 text-center font-sans text-label-lg text-on-primary"
                  onClick={() => setOpen(false)}
                >
                  Create Account
                </Link>
              </>
            )}
          </div>
        </nav>
      ) : null}
    </div>
  );
}
