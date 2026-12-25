"use client";

import { AlertTriangle, Bot, ShieldCheck } from "lucide-react";

import { ErrorState } from "@/components/ui/states";
import { useAuth } from "@/lib/auth/session";

/**
 * AI Management — backend-এ কোনো admin AI endpoint নেই (শুধু patient triage)।
 * তাই provider/model/usage/keys নিয়ে কোনো তথ্য বানানো হয় না; honest limitation দেখাই।
 */
export default function AdminAiManagementPage() {
  const { user } = useAuth();

  if (user && user.role !== "admin") {
    return <ErrorState message="This page is available to platform administrators only." />;
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
          AI Management
        </h1>
        <p className="font-sans text-body-md text-on-surface-variant">
          AI triage configuration and monitoring.
        </p>
      </div>

      <div className="flex items-start gap-3 rounded-2xl border border-outline bg-surface p-5 lg:p-6">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-on-surface-variant" aria-hidden="true" />
        <div className="flex flex-col gap-2">
          <h2 className="font-display text-title-lg text-on-surface">
            AI management is not available
          </h2>
          <p className="font-sans text-body-sm text-on-surface-variant">
            The ProCare backend currently exposes only the patient-facing AI triage endpoint
            (<code className="rounded bg-background px-1">POST /api/ai/triage</code>). There is no
            admin API for provider credentials, model selection, usage analytics or guardrail
            configuration, so this screen does not display or edit those values.
          </p>
        </div>
      </div>

      <section className="flex flex-col gap-3 rounded-2xl border border-outline bg-surface p-5 lg:p-6">
        <div className="flex items-center gap-2">
          <Bot className="h-5 w-5 text-deep-teal" aria-hidden="true" />
          <h2 className="font-display text-title-lg text-on-surface">What exists today</h2>
        </div>
        <ul className="flex flex-col gap-2">
          {[
            "Patient AI triage suggests a department and eligible specialists with a visible disclaimer.",
            "Emergency red-flag symptoms are escalated before any model call.",
            "Daily per-patient and global triage quotas are enforced server-side.",
            "Provider credentials are server-managed environment variables and are never exposed in the UI.",
          ].map((item) => (
            <li
              key={item}
              className="flex items-start gap-2 rounded-lg bg-background p-3 font-sans text-body-sm text-on-surface"
            >
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-deep-teal" aria-hidden="true" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
