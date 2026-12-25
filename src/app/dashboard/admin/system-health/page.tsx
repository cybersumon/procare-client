"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Activity, RefreshCw } from "lucide-react";

import { ErrorState, Skeleton } from "@/components/ui/states";
import { healthApi } from "@/lib/api/admin";
import { getApiErrorMessage } from "@/lib/api/client";
import { useAuth } from "@/lib/auth/session";
import { formatDhakaDateTime } from "@/lib/booking";

interface HealthCheckResult {
  ok: boolean;
  service: string;
  status: string;
  durationMs: number;
  checkedAt: string;
}

/** GET /api/health-এর real round-trip মেপে response time বের করি (কোনো অনুমান নয়)। */
async function runHealthCheck(): Promise<HealthCheckResult> {
  const startedAt = performance.now();
  const response = await healthApi.get();
  const durationMs = Math.round(performance.now() - startedAt);
  return {
    ok: response.success === true && response.status === "ok",
    service: response.service,
    status: response.status,
    durationMs,
    checkedAt: new Date().toISOString(),
  };
}

export default function AdminSystemHealthPage() {
  const { user } = useAuth();
  const [manualCheckedAt, setManualCheckedAt] = useState<string | null>(null);

  const healthQuery = useQuery({
    queryKey: ["admin-system-health"],
    queryFn: runHealthCheck,
    enabled: user?.role === "admin",
    retry: false,
    refetchOnWindowFocus: false,
  });

  if (user && user.role !== "admin") {
    return <ErrorState message="This page is available to platform administrators only." />;
  }

  const result = healthQuery.data;
  const lastChecked = manualCheckedAt ?? result?.checkedAt ?? null;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
            System Health
          </h1>
          <p className="font-sans text-body-md text-on-surface-variant">
            Live availability check of the ProCare API.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setManualCheckedAt(new Date().toISOString());
            void healthQuery.refetch();
          }}
          disabled={healthQuery.isFetching}
          className="inline-flex items-center gap-1.5 rounded-full border border-outline bg-surface px-4 py-2 font-sans text-label-md text-on-surface transition-colors hover:bg-surface-container disabled:opacity-60"
        >
          <RefreshCw
            className={`h-4 w-4 ${healthQuery.isFetching ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
          {healthQuery.isFetching ? "Checking…" : "Refresh"}
        </button>
      </div>

      {healthQuery.isLoading ? (
        <Skeleton className="h-40 w-full rounded-2xl" />
      ) : healthQuery.isError ? (
        <ErrorState
          message={getApiErrorMessage(healthQuery.error)}
          onRetry={() => void healthQuery.refetch()}
        />
      ) : result ? (
        <section className="flex flex-col gap-4 rounded-2xl border border-outline bg-surface p-5 lg:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Activity
                className={`h-5 w-5 ${result.ok ? "text-deep-teal" : "text-error"}`}
                aria-hidden="true"
              />
              <h2 className="font-display text-title-lg text-on-surface">API Health Check</h2>
            </div>
            <span
              className={`rounded-full px-3 py-1 font-sans text-label-md ${
                result.ok
                  ? "bg-deep-teal text-on-primary"
                  : "border border-error/40 bg-surface text-error"
              }`}
            >
              {result.ok ? "Operational" : "Degraded"}
            </span>
          </div>

          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-lg bg-background p-4">
              <dt className="font-sans text-body-sm text-on-surface-variant">Service</dt>
              <dd className="font-sans text-label-lg text-on-surface">{result.service}</dd>
            </div>
            <div className="rounded-lg bg-background p-4">
              <dt className="font-sans text-body-sm text-on-surface-variant">Reported Status</dt>
              <dd className="font-sans text-label-lg text-on-surface">{result.status}</dd>
            </div>
            <div className="rounded-lg bg-background p-4">
              <dt className="font-sans text-body-sm text-on-surface-variant">Response Time</dt>
              <dd className="font-sans text-label-lg tabular-nums text-on-surface">
                {result.durationMs} ms
              </dd>
            </div>
            <div className="rounded-lg bg-background p-4">
              <dt className="font-sans text-body-sm text-on-surface-variant">Last Checked</dt>
              <dd className="font-sans text-label-lg text-on-surface">
                {lastChecked ? formatDhakaDateTime(lastChecked) : "—"}
              </dd>
            </div>
          </dl>
        </section>
      ) : null}

      <section className="flex flex-col gap-3 rounded-2xl border border-outline bg-surface p-5 lg:p-6">
        <h2 className="font-display text-title-lg text-on-surface">Unavailable Metrics</h2>
        <p className="font-sans text-body-sm text-on-surface-variant">
          The ProCare backend does not expose database, payment gateway, AI provider or storage
          telemetry. These metrics are intentionally not shown rather than estimated.
        </p>
        <ul className="flex flex-col gap-2">
          {[
            "Database connection & query latency",
            "SSLCommerz gateway webhook status",
            "AI triage provider latency",
            "Object storage / document upload status",
            "Server CPU, memory & uptime",
          ].map((item) => (
            <li
              key={item}
              className="flex items-center justify-between gap-3 rounded-lg border border-outline bg-background p-3"
            >
              <span className="font-sans text-body-sm text-on-surface">{item}</span>
              <span className="shrink-0 rounded-full border border-outline bg-surface px-2.5 py-0.5 font-sans text-label-md text-on-surface-variant">
                Not available
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
