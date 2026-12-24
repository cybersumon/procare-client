"use client";

import { useState } from "react";
import { FileText, Loader2 } from "lucide-react";
import { toast } from "react-toastify";

import { getApiErrorMessage } from "@/lib/api/client";
import { paymentsApi } from "@/lib/api/appointments";

/**
 * Verified paid transaction-এর PDF receipt ডাউনলোড করে।
 * Backend Bearer JWT চায়, তাই token সহ fetch করে Blob URL তৈরি করি।
 */
export function ReceiptButton({
  appointmentId,
  className,
  label = "View Payment Receipt",
}: {
  appointmentId: string;
  className?: string;
  label?: string;
}) {
  const [isDownloading, setIsDownloading] = useState(false);

  const handleDownload = async () => {
    if (isDownloading) return;
    setIsDownloading(true);
    try {
      const blob = await paymentsApi.downloadReceipt(appointmentId);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `ProCare-receipt-${appointmentId}.pdf`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={() => void handleDownload()}
      disabled={isDownloading}
      className={
        className ??
        "inline-flex items-center justify-center gap-2 rounded-full border border-outline bg-surface px-6 py-3.5 font-sans text-label-lg text-on-surface transition-colors hover:bg-surface-container disabled:cursor-not-allowed disabled:opacity-70"
      }
    >
      {isDownloading ? (
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
      ) : (
        <FileText className="h-4 w-4" aria-hidden="true" />
      )}
      <span>{isDownloading ? "Preparing receipt…" : label}</span>
    </button>
  );
}
