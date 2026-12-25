import type { RefundStatus } from "@/lib/api/financial";

export const REFUND_STATUS_LABELS: Record<RefundStatus, string> = {
  pending: "Pending review",
  approved: "Approved",
  processing: "Processing",
  completed: "Completed",
  rejected: "Rejected",
  failed: "Failed",
};

export function refundStatusTone(
  status: RefundStatus,
): "success" | "neutral" | "danger" | "muted" {
  if (status === "completed") return "success";
  if (status === "rejected" || status === "failed") return "danger";
  if (status === "pending" || status === "approved" || status === "processing") return "muted";
  return "neutral";
}

/** Refund-এর পরবর্তী অনুমোদিত ধাপ — backend transition নিয়মের সাথে মিলে।
 * `completed` বাদ: trusted provider verification integration না থাকায় admin API-তে নিষ্ক্রিয়। */
export function nextRefundStatuses(status: RefundStatus): RefundStatus[] {
  if (status === "pending") return ["approved", "rejected"];
  if (status === "approved") return ["processing", "failed"];
  if (status === "processing") return ["failed"];
  return [];
}

/** Invoice/receipt প্রিন্টের জন্য নিরাপদ filename। */
export function invoiceFileName(invoiceNumber: string): string {
  const safe = invoiceNumber.replace(/[^A-Za-z0-9_-]/g, "");
  return `ProCare-invoice-${safe || "record"}.pdf`;
}

/** Date range preset → { from, to } (Asia/Dhaka তারিখ, YYYY-MM-DD)। */
export function resolveDateRangePreset(
  preset: "30d" | "90d" | "ytd" | "all",
  today: string,
): { from?: string; to?: string } {
  if (preset === "all") return {};
  const [year, month, day] = today.split("-").map(Number);
  const base = new Date(Date.UTC(year, month - 1, day));
  if (preset === "ytd") {
    return { from: `${year}-01-01`, to: today };
  }
  const days = preset === "30d" ? 29 : 89;
  base.setUTCDate(base.getUTCDate() - days);
  return { from: base.toISOString().slice(0, 10), to: today };
}

/** Minor unit (paisa) → প্রদর্শনযোগ্য taka string। */
export function formatMinorAmount(minor: number): string {
  if (!Number.isFinite(minor)) return "0.00";
  return (Math.round(minor) / 100).toFixed(2);
}

/** Commission snapshot থেকে net earnings (taka)। */
export function commissionNetTaka(commission: {
  grossMinor: number;
  commissionMinor: number;
  netMinor: number;
}): { gross: number; commission: number; net: number } {
  return {
    gross: commission.grossMinor / 100,
    commission: commission.commissionMinor / 100,
    net: commission.netMinor / 100,
  };
}
