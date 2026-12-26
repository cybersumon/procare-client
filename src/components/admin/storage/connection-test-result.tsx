"use client";

import { CheckCircle2, Loader2, XCircle } from "lucide-react";

import { cn } from "@/lib/utils";
import type { ConnectionTestResult as ConnectionTestResultData } from "@/lib/api/storage-management";

/** Connection test-এর ধাপভিত্তিক ফলাফল — write, read, integrity, delete। */
export function ConnectionTestResult({
  result,
  isTesting,
}: {
  result: ConnectionTestResultData | null;
  isTesting: boolean;
}) {
  if (isTesting) {
    return (
      <div
        role="status"
        className="flex items-center gap-3 rounded-xl border border-info/30 bg-info/10 p-4"
      >
        <Loader2 className="h-5 w-5 animate-spin text-info" aria-hidden="true" />
        <div className="flex flex-col">
          <span className="font-sans text-label-lg text-on-surface">Testing connection…</span>
          <span className="font-sans text-body-sm text-on-surface-variant">
            Writing a synthetic test object, reading it back and cleaning up.
          </span>
        </div>
      </div>
    );
  }

  if (!result) return null;

  return (
    <div
      role="status"
      className={cn(
        "flex flex-col gap-3 rounded-xl border p-4",
        result.ok ? "border-mint-accent bg-soft-mint" : "border-error/40 bg-surface",
      )}
    >
      <div className="flex items-start gap-3">
        {result.ok ? (
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-deep-teal" aria-hidden="true" />
        ) : (
          <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-error" aria-hidden="true" />
        )}
        <div className="flex flex-col gap-0.5">
          <span className="font-sans text-label-lg text-on-surface">{result.message}</span>
          <span className="font-sans text-body-sm tabular-nums text-on-surface-variant">
            Completed in {result.durationMs} ms
          </span>
        </div>
      </div>

      <ul className="flex flex-col gap-1.5">
        {result.steps.map((step) => (
          <li key={step.step} className="flex items-start gap-2">
            {step.ok ? (
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" aria-hidden="true" />
            ) : (
              <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-error" aria-hidden="true" />
            )}
            <span className="font-sans text-body-sm text-on-surface">
              <span className="font-medium capitalize">{step.step}</span> — {step.detail}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
