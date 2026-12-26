"use client";

import { HardDrive } from "lucide-react";

import { cn } from "@/lib/utils";
import type { StorageProviderKind } from "@/lib/api/storage-management";

/**
 * Provider brand mark — Amazon S3 (bucket glyph) ও Cloudflare R2 (cloud glyph)।
 * Inline SVG যাতে কোনো external asset বা network নির্ভরতা না থাকে।
 */
export function StorageProviderIcon({
  provider,
  className,
  size = 40,
}: {
  provider: StorageProviderKind;
  className?: string;
  size?: number;
}) {
  if (provider === "s3") {
    return (
      <span
        className={cn(
          "inline-flex shrink-0 items-center justify-center rounded-xl border border-[#FF9900]/25 bg-[#FF9900]/10",
          className,
        )}
        style={{ width: size, height: size }}
        aria-hidden="true"
      >
        <svg viewBox="0 0 24 24" width={size * 0.6} height={size * 0.6} fill="none">
          <path
            d="M5.5 6.2h13l-1.1 12.1a1.4 1.4 0 0 1-1.4 1.3H8a1.4 1.4 0 0 1-1.4-1.3L5.5 6.2Z"
            fill="#FF9900"
            fillOpacity="0.9"
          />
          <path d="M4.2 6.2h15.6" stroke="#FF9900" strokeWidth="1.6" strokeLinecap="round" />
          <path
            d="M9.4 9.6c1.6.7 3.6.7 5.2 0"
            stroke="#fff"
            strokeWidth="1.3"
            strokeLinecap="round"
          />
        </svg>
      </span>
    );
  }

  if (provider === "r2") {
    return (
      <span
        className={cn(
          "inline-flex shrink-0 items-center justify-center rounded-xl border border-[#F38020]/25 bg-[#F38020]/10",
          className,
        )}
        style={{ width: size, height: size }}
        aria-hidden="true"
      >
        <svg viewBox="0 0 24 24" width={size * 0.62} height={size * 0.62} fill="none">
          <path
            d="M7.4 17.5h9.2a3.4 3.4 0 0 0 .5-6.76 5.1 5.1 0 0 0-9.72-1.2A3.9 3.9 0 0 0 7.4 17.5Z"
            fill="#F38020"
            fillOpacity="0.9"
          />
          <path
            d="M9.6 13.4h4.8"
            stroke="#fff"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </svg>
      </span>
    );
  }

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-xl border border-mint-accent bg-soft-mint text-deep-teal",
        className,
      )}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <HardDrive style={{ width: size * 0.5, height: size * 0.5 }} />
    </span>
  );
}
