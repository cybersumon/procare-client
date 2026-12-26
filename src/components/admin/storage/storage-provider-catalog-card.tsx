"use client";

import { Plus } from "lucide-react";

import { StorageProviderIcon } from "@/components/admin/storage/storage-provider-icon";
import { providerDescription, providerDisplayName } from "@/lib/api/storage-management";
import type { StorageProviderKind } from "@/lib/api/storage-management";

/**
 * Available provider catalog card — database-এ কোনো configuration না থাকলেও
 * Amazon S3, Cloudflare R2 ও Local storage discoverable থাকে।
 * Configured instance নয়, বরং "কোন provider সমর্থিত" তা দেখায়।
 */
export function StorageProviderCatalogCard({
  provider,
  configuredCount,
  onConfigure,
}: {
  provider: StorageProviderKind;
  configuredCount: number;
  onConfigure: () => void;
}) {
  return (
    <article className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-4 shadow-soft transition-shadow hover:shadow-elevated">
      <div className="flex items-start justify-between gap-3">
        <StorageProviderIcon provider={provider} size={40} />
        <span className="rounded-full border border-outline bg-background px-2.5 py-0.5 font-sans text-label-md text-on-surface-variant">
          {configuredCount > 0 ? `${configuredCount} configured` : "Not configured"}
        </span>
      </div>

      <div className="flex flex-col gap-1">
        <h3 className="font-display text-title-md text-on-surface">
          {providerDisplayName(provider)}
        </h3>
        <p className="font-sans text-body-sm text-on-surface-variant">
          {providerDescription(provider)}
        </p>
      </div>

      <button
        type="button"
        onClick={onConfigure}
        className="mt-auto inline-flex w-fit items-center gap-1.5 rounded-full border border-outline px-3 py-1.5 font-sans text-label-md text-on-surface transition-colors hover:bg-surface-container focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
        Configure {providerDisplayName(provider)}
      </button>
    </article>
  );
}
