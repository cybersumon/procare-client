"use client";

import { EmptyState } from "@/components/ui/states";
import { cn } from "@/lib/utils";
import { providerDisplayName, type StorageAuditEntry } from "@/lib/api/storage-management";
import { formatDhakaDateTime } from "@/lib/booking";

const ACTION_LABELS: Record<string, string> = {
  config_created: "Configuration created",
  config_updated: "Configuration updated",
  config_deleted: "Configuration deleted",
  default_provider_changed: "Default provider changed",
  connection_test: "Connection test",
};

/** Storage configuration audit history — কোনো credential metadata-তে নেই। */
export function StorageAuditTable({ entries }: { entries: StorageAuditEntry[] }) {
  if (entries.length === 0) {
    return (
      <EmptyState
        title="No storage activity yet"
        description="Configuration changes and connection tests will appear here."
      />
    );
  }

  return (
    <div className="rounded-xl border border-outline bg-surface">
      {/* Desktop: table */}
      <div className="hidden overflow-x-auto sm:block">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-outline bg-background">
              <th className="px-4 py-3 font-sans text-label-md text-on-surface-variant">Action</th>
              <th className="px-4 py-3 font-sans text-label-md text-on-surface-variant">Provider</th>
              <th className="px-4 py-3 font-sans text-label-md text-on-surface-variant">Outcome</th>
              <th className="px-4 py-3 font-sans text-label-md text-on-surface-variant">When</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((entry) => (
              <tr key={entry.id} className="border-b border-outline last:border-0">
                <td className="px-4 py-3 font-sans text-body-sm text-on-surface">
                  {ACTION_LABELS[entry.action] ?? entry.action.replace(/_/g, " ")}
                </td>
                <td className="px-4 py-3 font-sans text-body-sm text-on-surface-variant">
                  {entry.provider ? providerDisplayName(entry.provider) : "—"}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={cn(
                      "inline-flex rounded-full border px-2.5 py-0.5 font-sans text-label-md",
                      entry.outcome === "success"
                        ? "border-mint-accent bg-soft-mint text-deep-teal"
                        : entry.outcome === "failed"
                          ? "border-error/40 bg-surface text-error"
                          : "border-outline bg-surface-container text-on-surface-variant",
                    )}
                  >
                    {entry.outcome}
                  </span>
                </td>
                <td className="px-4 py-3 font-sans text-body-sm tabular-nums text-on-surface-variant">
                  {formatDhakaDateTime(entry.createdAt)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile: record list — horizontal scroll ছাড়াই পড়া যায় */}
      <ul className="flex flex-col divide-y divide-outline sm:hidden">
        {entries.map((entry) => (
          <li key={entry.id} className="flex flex-col gap-1.5 p-4">
            <div className="flex items-start justify-between gap-2">
              <span className="font-sans text-label-lg text-on-surface">
                {ACTION_LABELS[entry.action] ?? entry.action.replace(/_/g, " ")}
              </span>
              <span
                className={cn(
                  "inline-flex shrink-0 rounded-full border px-2.5 py-0.5 font-sans text-label-md",
                  entry.outcome === "success"
                    ? "border-mint-accent bg-soft-mint text-deep-teal"
                    : entry.outcome === "failed"
                      ? "border-error/40 bg-surface text-error"
                      : "border-outline bg-surface-container text-on-surface-variant",
                )}
              >
                {entry.outcome}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-sans text-body-sm text-on-surface-variant">
              <span>{entry.provider ? providerDisplayName(entry.provider) : "—"}</span>
              <span className="tabular-nums">{formatDhakaDateTime(entry.createdAt)}</span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
