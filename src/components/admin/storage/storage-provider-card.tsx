"use client";

import { useState } from "react";
import {
  Check,
  MoreVertical,
  Plug,
  Settings2,
  Star,
  Trash2,
  Power,
} from "lucide-react";

import { StorageProviderIcon } from "@/components/admin/storage/storage-provider-icon";
import { ProviderStatusIndicator } from "@/components/admin/storage/provider-status-indicator";
import { cn } from "@/lib/utils";
import {
  isConfigComplete,
  providerDescription,
  providerDisplayName,
  type StorageConfig,
} from "@/lib/api/storage-management";
import { formatDhakaDateTime } from "@/lib/booking";

/** Provider card — Amazon S3 / Cloudflare R2 / Local storage। */
export function StorageProviderCard({
  config,
  isTesting,
  onTest,
  onManage,
  onSetDefault,
  onToggleEnabled,
  onDelete,
}: {
  config: StorageConfig;
  isTesting: boolean;
  onTest: () => void;
  onManage: () => void;
  onSetDefault: () => void;
  onToggleEnabled: () => void;
  onDelete: () => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const complete = isConfigComplete(config);

  const status = isTesting
    ? "testing"
    : !config.enabled
      ? "disabled"
      : !complete
        ? "not_configured"
        : config.lastTestStatus === "success"
          ? "connected"
          : config.lastTestStatus === "failed"
            ? "failed"
            : "disconnected";

  return (
    <article
      className={cn(
        "relative flex h-full flex-col gap-4 rounded-xl border bg-surface p-5 shadow-soft transition-all hover:shadow-elevated",
        config.isDefault ? "border-deep-teal/40 ring-1 ring-deep-teal/15" : "border-outline",
      )}
    >
      {config.isDefault ? (
        <span className="absolute -top-2.5 left-5 inline-flex items-center gap-1 rounded-full bg-deep-teal px-2.5 py-0.5 font-sans text-label-md text-on-primary">
          <Star className="h-3 w-3" aria-hidden="true" />
          Default provider
        </span>
      ) : null}

      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <StorageProviderIcon provider={config.provider} size={44} />
          <div className="flex min-w-0 flex-col gap-0.5">
            <h3 className="font-display text-title-md text-on-surface">
              {providerDisplayName(config.provider)}
            </h3>
            <span className="font-sans text-body-sm text-on-surface-variant">{config.label}</span>
          </div>
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-label={`More actions for ${config.label}`}
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            className="rounded-lg p-1.5 text-on-surface-variant transition-colors hover:bg-surface-container focus:outline-none focus:ring-2 focus:ring-ring"
          >
            <MoreVertical className="h-4 w-4" aria-hidden="true" />
          </button>
          {menuOpen ? (
            <>
              <button
                type="button"
                aria-label="Close menu"
                className="fixed inset-0 z-10 cursor-default"
                onClick={() => setMenuOpen(false)}
              />
              <div
                role="menu"
                className="absolute right-0 top-9 z-20 flex w-52 flex-col overflow-hidden rounded-xl border border-outline bg-surface p-1 shadow-elevated"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onToggleEnabled();
                  }}
                  className="flex items-center gap-2 rounded-lg px-3 py-2 text-left font-sans text-body-sm text-on-surface hover:bg-surface-container"
                >
                  <Power className="h-3.5 w-3.5" aria-hidden="true" />
                  {config.enabled ? "Disable provider" : "Enable provider"}
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onDelete();
                  }}
                  disabled={config.isDefault}
                  className="flex items-center gap-2 rounded-lg px-3 py-2 text-left font-sans text-body-sm text-error hover:bg-red-50 disabled:opacity-40"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Delete configuration
                </button>
              </div>
            </>
          ) : null}
        </div>
      </div>

      <p className="font-sans text-body-sm text-on-surface-variant">
        {providerDescription(config.provider)}
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <ProviderStatusIndicator status={status} />
        {config.isDefault ? (
          <span className="inline-flex items-center gap-1 rounded-full border border-mint-accent bg-soft-mint px-2.5 py-1 font-sans text-label-md text-deep-teal">
            <Check className="h-3 w-3" aria-hidden="true" />
            Active
          </span>
        ) : null}
      </div>

      <dl className="grid grid-cols-1 gap-2 rounded-xl border border-outline bg-background p-3 sm:grid-cols-2">
        {config.provider === "local" ? (
          <div className="flex flex-col gap-0.5 sm:col-span-2">
            <dt className="font-sans text-label-md text-on-surface-variant">Directory</dt>
            <dd className="truncate font-sans text-body-sm text-on-surface">
              {config.localDir ?? "Not set"}
            </dd>
          </div>
        ) : (
          <>
            <div className="flex flex-col gap-0.5">
              <dt className="font-sans text-label-md text-on-surface-variant">Bucket</dt>
              <dd className="truncate font-sans text-body-sm text-on-surface">
                {config.bucket ?? "Not set"}
              </dd>
            </div>
            <div className="flex flex-col gap-0.5">
              <dt className="font-sans text-label-md text-on-surface-variant">
                {config.provider === "r2" ? "Account ID" : "Region"}
              </dt>
              <dd className="truncate font-sans text-body-sm text-on-surface">
                {config.provider === "r2" ? (config.accountId ?? "Not set") : (config.region ?? "Not set")}
              </dd>
            </div>
            <div className="flex flex-col gap-0.5 sm:col-span-2">
              <dt className="font-sans text-label-md text-on-surface-variant">Endpoint</dt>
              <dd className="truncate font-sans text-body-sm text-on-surface">
                {config.endpoint ?? "AWS default"}
              </dd>
            </div>
          </>
        )}
        <div className="flex flex-col gap-0.5 sm:col-span-2">
          <dt className="font-sans text-label-md text-on-surface-variant">Last connection test</dt>
          <dd className="font-sans text-body-sm tabular-nums text-on-surface">
            {config.lastTestedAt ? formatDhakaDateTime(config.lastTestedAt) : "Never tested"}
          </dd>
        </div>
      </dl>

      <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-outline pt-3">
        <button
          type="button"
          onClick={onTest}
          disabled={isTesting || !config.enabled}
          className="inline-flex items-center gap-1.5 rounded-full border border-outline px-3 py-1.5 font-sans text-label-md text-on-surface transition-colors hover:bg-surface-container disabled:opacity-50"
        >
          <Plug className="h-3.5 w-3.5" aria-hidden="true" />
          {isTesting ? "Testing…" : "Test Connection"}
        </button>
        <button
          type="button"
          onClick={onManage}
          className="inline-flex items-center gap-1.5 rounded-full border border-outline px-3 py-1.5 font-sans text-label-md text-on-surface transition-colors hover:bg-surface-container"
        >
          <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
          Manage Configuration
        </button>
        {!config.isDefault ? (
          <button
            type="button"
            onClick={onSetDefault}
            disabled={!config.enabled}
            className="inline-flex items-center gap-1.5 rounded-full bg-deep-teal px-3 py-1.5 font-sans text-label-md text-on-primary transition-colors hover:bg-primary disabled:opacity-50"
          >
            <Star className="h-3.5 w-3.5" aria-hidden="true" />
            Set as Default
          </button>
        ) : null}
      </div>
    </article>
  );
}
