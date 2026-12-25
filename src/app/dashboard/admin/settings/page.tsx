"use client";

import Link from "next/link";
import { AlertTriangle, Settings2 } from "lucide-react";

import { ErrorState } from "@/components/ui/states";
import { useAuth } from "@/lib/auth/session";

/**
 * Platform Settings — backend-এ কোনো persisted platform-settings endpoint নেই।
 * যেসব setting সত্যিই persist হয় সেগুলো আলাদা page-এ link করি; বাকিটা honest unavailable।
 */
export default function AdminSettingsPage() {
  const { user } = useAuth();

  if (user && user.role !== "admin") {
    return <ErrorState message="This page is available to platform administrators only." />;
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
          Platform Settings
        </h1>
        <p className="font-sans text-body-md text-on-surface-variant">
          Global platform configuration.
        </p>
      </div>

      <div className="flex items-start gap-3 rounded-2xl border border-outline bg-surface p-5 lg:p-6">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-on-surface-variant" aria-hidden="true" />
        <div className="flex flex-col gap-2">
          <h2 className="font-display text-title-lg text-on-surface">
            Platform settings are not available
          </h2>
          <p className="font-sans text-body-sm text-on-surface-variant">
            The ProCare backend does not expose a persisted platform-settings endpoint. Global
            values such as fees, quotas and provider credentials are server-managed environment
            configuration and cannot be edited from the dashboard.
          </p>
        </div>
      </div>

      <section className="flex flex-col gap-3 rounded-2xl border border-outline bg-surface p-5 lg:p-6">
        <div className="flex items-center gap-2">
          <Settings2 className="h-5 w-5 text-deep-teal" aria-hidden="true" />
          <h2 className="font-display text-title-lg text-on-surface">
            Settings you can manage today
          </h2>
        </div>
        <div className="flex flex-col gap-2">
          {[
            {
              href: "/dashboard/admin/homepage-management",
              label: "Homepage curation",
              description: "Hero doctors, featured specialists and featured facilities.",
            },
            {
              href: "/dashboard/admin/departments",
              label: "Departments & specialties",
              description: "Manage the platform department list.",
            },
            {
              href: "/dashboard/admin/profile",
              label: "Your admin profile & security",
              description: "Name, phone, avatar, password and active sessions.",
            },
          ].map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="flex flex-col gap-1 rounded-lg border border-outline bg-background p-4 transition-colors hover:bg-surface-container"
            >
              <span className="font-sans text-label-lg text-on-surface">{item.label}</span>
              <span className="font-sans text-body-sm text-on-surface-variant">
                {item.description}
              </span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
