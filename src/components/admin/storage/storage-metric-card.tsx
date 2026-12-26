"use client";

import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

/** Dashboard metric card — প্রকৃত backend ডেটা থেকে, কোনো অনুমান নয়। */
export function StorageMetricCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "default",
  className,
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon: LucideIcon;
  tone?: "default" | "success" | "warning" | "danger";
  className?: string;
}) {
  const iconTone =
    tone === "success"
      ? "bg-soft-mint text-deep-teal border-mint-accent"
      : tone === "warning"
        ? "bg-warning/10 text-warning border-warning/25"
        : tone === "danger"
          ? "bg-error/10 text-error border-error/25"
          : "bg-surface-container text-on-surface-variant border-outline";

  return (
    <div
      className={cn(
        "group flex h-full flex-col gap-2 rounded-xl border border-outline bg-surface p-4 shadow-soft transition-shadow hover:shadow-elevated",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <span className="font-sans text-label-md text-on-surface-variant">{label}</span>
        <span
          className={cn(
            "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border",
            iconTone,
          )}
        >
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
      </div>
      {/* মান ছোট রাখা হয়েছে যাতে ৪-কলাম গ্রিডে কার্ড অতিরিক্ত লম্বা না হয়। */}
      <span className="truncate font-display text-title-lg tabular-nums text-on-surface">
        {value}
      </span>
      {hint ? (
        <span className="font-sans text-body-sm text-on-surface-variant">{hint}</span>
      ) : null}
    </div>
  );
}
