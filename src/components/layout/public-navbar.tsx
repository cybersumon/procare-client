"use client";

import { useState } from "react";
import Link from "next/link";
import { HeartPulse, Menu, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth/session";
import { ROLE_LABELS } from "@/lib/auth/roles";

const PUBLIC_LINKS = [
  { href: "/", label: "Home" },
  { href: "/facilities", label: "Facilities" },
  { href: "/doctors", label: "Find Specialists" },
];

export function PublicNavbar() {
  const [open, setOpen] = useState(false);
  const { user, isLoading, logout } = useAuth();

  return (
    <header className="sticky top-0 z-40 border-b border-outline bg-surface/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 md:px-6">
        <Link href="/" className="flex items-center gap-2 text-foreground" aria-label="ProCare home">
          <span className="flex h-9 w-9 items-center justify-center rounded-md bg-soft-mint">
            <HeartPulse className="h-5 w-5 text-primary" aria-hidden="true" />
          </span>
          <span className="font-display text-title-lg tracking-tight">ProCare</span>
        </Link>

        <nav className="hidden items-center gap-7 md:flex" aria-label="Main navigation">
          {PUBLIC_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-body-sm font-medium text-on-surface-variant transition-colors hover:text-primary"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          {isLoading ? null : user ? (
            <>
              <span className="text-body-sm text-secondary-text">
                {user.name} · {ROLE_LABELS[user.role]}
              </span>
              <Button asChild variant="outline" size="sm">
                <Link href="/dashboard">Dashboard</Link>
              </Button>
              <Button variant="ghost" size="sm" onClick={() => void logout()}>
                Logout
              </Button>
            </>
          ) : (
            <>
              <Button asChild variant="ghost" size="sm">
                <Link href="/login">Login</Link>
              </Button>
              <Button asChild size="sm">
                <Link href="/register">Register</Link>
              </Button>
            </>
          )}
        </div>

        <button
          type="button"
          className="rounded-md p-2 text-on-surface-variant hover:bg-surface-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:hidden"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          aria-controls="mobile-navigation"
          onClick={() => setOpen((value) => !value)}
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {open ? (
        <nav
          id="mobile-navigation"
          className="border-t border-outline bg-surface px-4 py-3 md:hidden"
          aria-label="Mobile navigation"
        >
          <div className="flex flex-col gap-1">
            {PUBLIC_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="rounded-md px-2 py-2 text-body-sm font-medium text-on-surface-variant hover:bg-surface-container"
                onClick={() => setOpen(false)}
              >
                {link.label}
              </Link>
            ))}
            {user ? (
              <>
                <Link
                  href="/dashboard"
                  className="rounded-md px-2 py-2 text-body-sm font-medium text-on-surface-variant hover:bg-surface-container"
                  onClick={() => setOpen(false)}
                >
                  Dashboard
                </Link>
                <button
                  type="button"
                  className="rounded-md px-2 py-2 text-left text-body-sm font-medium text-on-surface-variant hover:bg-surface-container"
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
                  className="rounded-md px-2 py-2 text-body-sm font-medium text-on-surface-variant hover:bg-surface-container"
                  onClick={() => setOpen(false)}
                >
                  Login
                </Link>
                <Link
                  href="/register"
                  className="rounded-md px-2 py-2 text-body-sm font-medium text-on-surface-variant hover:bg-surface-container"
                  onClick={() => setOpen(false)}
                >
                  Register
                </Link>
              </>
            )}
          </div>
        </nav>
      ) : null}
    </header>
  );
}
