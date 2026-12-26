"use client";

import { CheckCircle2, CircleDashed, Loader2, XCircle, Ban } from "lucide-react";

import { cn } from "@/lib/utils";

export type ProviderStatusKind =
  | "connected"
  | "disconnected"
  | "testing"
  | "failed"
  | "disabled"
  | "not_configured";

const STATUS_META: Record<
  ProviderStatusKind,
  { label: string; className: string; dotClassName: string }
> = {
  connected: {
    label: "Connected",
    className: "border-mint-accent bg-soft-mint text-deep-teal",
    dotClassName: "bg-success",
  },
  disconnected: {
    label: "Disconnected",
    className: "border-outline bg-surface-container text-on-surface-variant",
    dotClassName: "bg-secondary-text",
  },
  testing: {
    label: "Testing",
    className: "border-info/30 bg-info/10 text-info",
    dotClassName: "bg-info",
  },
  failed: {
    label: "Failed",
    className: "border-error/40 bg-surface text-error",
    dotClassName: "bg-error",
  },
  disabled: {
    label: "Disabled",
    className: "border-outline bg-surface-container text-on-surface-variant",
    dotClassName: "bg-secondary-text",
  },
  not_configured: {
    label: "Not configured",
    className: "border-warning/30 bg-warning/10 text-warning",
    dotClassName: "bg-warning",
  },
};

/** Provider connection status — রঙের সঙ্গে সবসময় পাঠ্য ও আইকন। */
export function ProviderStatusIndicator({
  status,
  className,
}: {
  status: ProviderStatusKind;
  className?: string;
}) {
  const meta = STATUS_META[status];
  const Icon =
    status === "connected"
      ? CheckCircle2
      : status === "failed"
        ? XCircle
        : status === "testing"
          ? Loader2
          : status === "disabled"
            ? Ban
            : CircleDashed;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 font-sans text-label-md",
        meta.className,
        className,
      )}
    >
      <Icon
        className={cn("h-3.5 w-3.5", status === "testing" && "animate-spin")}
        aria-hidden="true"
      />
      {meta.label}
    </span>
  );
}
