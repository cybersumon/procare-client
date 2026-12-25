"use client";

import { AlertTriangle, ScrollText } from "lucide-react";

import { ErrorState } from "@/components/ui/states";
import { useAuth } from "@/lib/auth/session";

/**
 * Audit Logs — backend-এ কোনো audit-log endpoint নেই।
 * তাই কোনো fabricated log entry দেখানো হয় না; honest limitation দেখাই।
 */
export default function AdminAuditLogsPage() {
  const { user } = useAuth();

  if (user && user.role !== "admin") {
    return <ErrorState message="This page is available to platform administrators only." />;
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
          Audit Logs
        </h1>
        <p className="font-sans text-body-md text-on-surface-variant">
          Administrative action history.
        </p>
      </div>

      <div className="flex items-start gap-3 rounded-2xl border border-outline bg-surface p-5 lg:p-6">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-on-surface-variant" aria-hidden="true" />
        <div className="flex flex-col gap-2">
          <h2 className="font-display text-title-lg text-on-surface">
            Audit logging is not available
          </h2>
          <p className="font-sans text-body-sm text-on-surface-variant">
            The ProCare backend does not currently record or expose an administrative audit trail.
            No audit log entries are shown here because none are stored.
          </p>
        </div>
      </div>

      <section className="flex flex-col gap-3 rounded-2xl border border-outline bg-surface p-5 lg:p-6">
        <div className="flex items-center gap-2">
          <ScrollText className="h-5 w-5 text-deep-teal" aria-hidden="true" />
          <h2 className="font-display text-title-lg text-on-surface">
            Where actions are recorded today
          </h2>
        </div>
        <ul className="flex flex-col gap-2">
          {[
            "Doctor verification decisions store reviewer and timestamp on the doctor record.",
            "Facility change requests keep their own status and review history.",
            "Homepage configuration stores the last updating admin and timestamp.",
            "Support tickets retain their status and assignment fields.",
          ].map((item) => (
            <li
              key={item}
              className="rounded-lg bg-background p-3 font-sans text-body-sm text-on-surface"
            >
              {item}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
