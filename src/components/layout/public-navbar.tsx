"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, HeartPulse, Menu, X } from "lucide-react";

import { useAuth } from "@/lib/auth/session";
import { ROLE_LABELS } from "@/lib/auth/roles";

// Homepage section anchors — যেকোনো পেজ থেকে কাজ করার জন্য "/#..." ফর্ম ব্যবহার করি।
const PUBLIC_LINKS = [
  { href: "/#featured-doctors", label: "Find Doctors" },
  { href: "/#featured-facilities", label: "Hospitals & Clinics" },
  { href: "/#specialties", label: "Specialties" },
  { href: "/#why-procare", label: "About" },
];

export function PublicNavbar() {
  const [open, setOpen] = useState(false);
  const { user, isLoading, logout } = useAuth();

  return (
    <div className="pointer-events-none sticky top-0 z-50 px-4 pt-3 md:px-6 md:pt-4">
      <header className="pointer-events-auto mx-auto flex max-w-7xl items-center justify-between gap-4 rounded-full border border-outline bg-surface/90 px-4 py-2.5 shadow-soft backdrop-blur-md md:px-6">
        <Link href="/" className="flex shrink-0 items-center gap-2 text-on-surface" aria-label="ProCare home">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-deep-teal text-on-primary">
            <HeartPulse className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="font-display text-title-lg tracking-tight">ProCare</span>
        </Link>

        <nav className="hidden items-center gap-6 lg:flex" aria-label="Main navigation">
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
            <>
              <span className="hidden whitespace-nowrap font-sans text-label-md text-secondary-text xl:inline">
                {user.name} · {ROLE_LABELS[user.role]}
              </span>
              <Link
                href="/dashboard"
                className="whitespace-nowrap rounded-full border border-outline bg-surface px-4 py-2 font-sans text-label-lg text-on-surface transition-colors hover:bg-surface-container"
              >
                Dashboard
              </Link>
              <button
                type="button"
                onClick={() => void logout()}
                className="whitespace-nowrap rounded-full px-4 py-2 font-sans text-label-lg text-on-surface transition-colors hover:bg-surface-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Logout
              </button>
            </>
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
