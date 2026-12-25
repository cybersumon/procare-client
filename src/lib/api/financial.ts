import { API_BASE_URL, ApiError, api } from "@/lib/api/client";
import { getAccessToken } from "@/lib/auth/token";
import type { ApiPaginated, ApiSuccess } from "@/lib/api/types";

/** GET /api/financial/invoices/appointments/:id — invoice/receipt snapshot। */
export interface InvoiceLineItem {
  description: string;
  quantity: number;
  unitPrice: string;
  total: string;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  appointmentId: string;
  paymentId: string | null;
  bookingReference: string;
  status: "issued" | "paid" | "void";
  issuedAt: string;
  currency: string;
  subtotal: string;
  tax: string;
  discount: string;
  total: string;
  lineItems: InvoiceLineItem[];
  patient: { name: string; email: string | null };
  provider: { doctorName: string; clinic: string; facilityName: string | null };
  service: { description: string; consultationAt: string | null; mode: string | null };
  payment: {
    tranId: string | null;
    valId: string | null;
    verifiedAt: string | null;
    gatewayStatus: string | null;
  };
}

export interface FinancialSummary {
  gross: number;
  commission?: number | null;
  commissionAvailable?: boolean;
  refunds?: number;
  net: number | null;
  currency: string;
}

export interface DoctorTransaction {
  id: string;
  appointmentId: string | null;
  bookingReference: string | null;
  tranId: string | null;
  amount: number;
  currency: string;
  paymentStatus: string | null;
  validatedAt: string | null;
  commission: {
    commissionMinor: number;
    netMinor: number;
    grossMinor: number;
    percentageBps: number;
    fixedMinor: number;
  } | null;
}

export interface FacilityTransaction {
  id: string;
  appointmentId: string | null;
  bookingReference: string | null;
  tranId: string | null;
  amount: number;
  currency: string;
  paymentStatus: string | null;
  validatedAt: string | null;
  createdAt: string | null;
}

export interface CommissionConfig {
  id: string;
  percentage: number;
  fixed: number;
  effectiveFrom: string;
  active: boolean;
  note: string | null;
  createdAt: string;
  updatedAt: string;
}

export type RefundStatus =
  | "pending"
  | "approved"
  | "processing"
  | "completed"
  | "rejected"
  | "failed";

export interface Refund {
  id: string;
  refundReference: string;
  paymentId: string;
  appointmentId: string;
  amount: string;
  currency: string;
  reason: string;
  status: RefundStatus;
  reviewedAt: string | null;
  reviewNote: string | null;
  gatewayRefundId: string | null;
  providerVerified: boolean;
  providerEvidence: {
    provider: string;
    providerRefundId: string;
    verifiedAt: string;
    rawStatus: string;
  } | null;
  completedAt: string | null;
  failureReason: string | null;
  history: Array<{ status: RefundStatus; at: string; by: string | null; note: string | null }>;
  createdAt: string;
  updatedAt: string;
}

export interface ReconciliationItem {
  id: string;
  appointmentId: string | null;
  bookingReference: string | null;
  tranId: string | null;
  amount: number;
  currency: string;
  paymentStatus: string | null;
  gatewayStatus: string | null;
  reconciliationRequired: boolean;
  reconciliationNote: string | null;
  validatedAt: string | null;
  mismatch: string | null;
  duplicateTranIds: string[];
}

export interface ReconciliationAction {
  id: string;
  paymentId: string;
  action: string;
  reason: string;
  actorId: string;
  previousState: {
    paymentStatus: string | null;
    reconciliationRequired: boolean;
    reconciliationNote: string | null;
  };
  createdAt: string;
}

export interface FinancialReport {
  from: string | null;
  to: string | null;
  currency: string;
  verifiedGross: number;
  completedRefunds: number;
  netRevenue: number;
  commission: number | null;
  commissionAvailable: boolean;
  paidCount: number;
  statusBreakdown: Array<{ status: string; count: number; amount: number }>;
  facilityBreakdown: Array<{
    facilityId: string | null;
    gross: number;
    refunds: number;
    net: number;
    count: number;
  }>;
  doctorBreakdown: Array<{
    doctorId: string;
    gross: number;
    refunds: number;
    net: number;
    count: number;
  }>;
}

/** Bearer JWT সহ CSV/PDF ডাউনলোড — সাধারণ <a href> নয়। */
async function downloadWithAuth(path: string, fallbackName: string): Promise<void> {
  const send = async (retryOn401: boolean): Promise<Response> => {
    const headers = new Headers();
    const token = await getAccessToken();
    if (token) headers.set("Authorization", `Bearer ${token}`);
    const response = await fetch(`${API_BASE_URL}${path}`, {
      method: "GET",
      headers,
      credentials: "include",
    });
    if (response.status === 401 && retryOn401) return send(false);
    if (!response.ok) {
      let message = "";
      try {
        const body = (await response.json()) as { message?: unknown };
        if (typeof body.message === "string") message = body.message;
      } catch {
        // JSON নয় এমন error body।
      }
      throw new ApiError(response.status, message);
    }
    return response;
  };

  const response = await send(true);
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fallbackName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export const financialApi = {
  invoice: (appointmentId: string) =>
    api.get<ApiSuccess<Invoice>>(
      `/api/financial/invoices/appointments/${encodeURIComponent(appointmentId)}`,
    ),

  doctorTransactions: (query: { from?: string; to?: string; page?: number; limit?: number } = {}) =>
    api.get<
      ApiPaginated<DoctorTransaction> & { summary: FinancialSummary }
    >("/api/financial/doctor/transactions", { query: { ...query } }),

  exportDoctorTransactions: (query: { from?: string; to?: string } = {}) =>
    downloadWithAuth(
      `/api/financial/doctor/transactions/export${buildQuery(query)}`,
      "ProCare-doctor-transactions.csv",
    ),

  facilityTransactions: (
    facilityId: string,
    query: { from?: string; to?: string; status?: string; page?: number; limit?: number } = {},
  ) =>
    api.get<ApiPaginated<FacilityTransaction> & { summary: FinancialSummary }>(
      `/api/financial/facility/${encodeURIComponent(facilityId)}/transactions`,
      { query: { ...query } },
    ),

  exportFacilityTransactions: (
    facilityId: string,
    query: { from?: string; to?: string } = {},
  ) =>
    downloadWithAuth(
      `/api/financial/facility/${encodeURIComponent(facilityId)}/transactions/export${buildQuery(query)}`,
      "ProCare-facility-transactions.csv",
    ),

  commissionConfigs: () =>
    api.get<ApiSuccess<CommissionConfig[]>>("/api/financial/admin/commission"),

  createCommissionConfig: (body: {
    percentage: number;
    fixed?: number;
    effectiveFrom?: string;
    note?: string;
  }) => api.post<ApiSuccess<CommissionConfig>>("/api/financial/admin/commission", body),

  refunds: (query: { status?: string; page?: number; limit?: number } = {}) =>
    api.get<ApiPaginated<Refund>>("/api/financial/admin/refunds", { query: { ...query } }),

  reviewRefund: (id: string, body: { decision: "approve" | "reject"; note?: string }) =>
    api.post<ApiSuccess<Refund>>(
      `/api/financial/admin/refunds/${encodeURIComponent(id)}/review`,
      body,
    ),

  updateRefundStatus: (
    id: string,
    body: {
      status: "processing" | "failed";
      note?: string;
    },
  ) =>
    api.patch<ApiSuccess<Refund>>(
      `/api/financial/admin/refunds/${encodeURIComponent(id)}/status`,
      body,
    ),

  requestRefund: (body: { paymentId: string; amount: number; reason: string }) =>
    api.post<ApiSuccess<Refund>>("/api/financial/refunds", body),

  myRefunds: (query: { page?: number; limit?: number } = {}) =>
    api.get<ApiPaginated<Refund>>("/api/financial/refunds/me", { query: { ...query } }),

  reconciliation: (query: { page?: number; limit?: number } = {}) =>
    api.get<ApiPaginated<ReconciliationItem>>("/api/financial/admin/reconciliation", {
      query: { ...query },
    }),

  reconciliationAction: (
    paymentId: string,
    body: { action: string; reason: string },
  ) =>
    api.post<ApiSuccess<ReconciliationAction>>(
      `/api/financial/admin/reconciliation/${encodeURIComponent(paymentId)}/actions`,
      body,
    ),

  reconciliationHistory: (paymentId: string) =>
    api.get<ApiSuccess<ReconciliationAction[]>>(
      `/api/financial/admin/reconciliation/${encodeURIComponent(paymentId)}/history`,
    ),

  retryVerification: (paymentId: string) =>
    api.post<
      ApiSuccess<{ verified: boolean; gatewayStatus: string; paymentStatus: string }>
    >(`/api/financial/admin/reconciliation/${encodeURIComponent(paymentId)}/retry-verification`),

  financialReport: (query: { from?: string; to?: string } = {}) =>
    api.get<ApiSuccess<FinancialReport>>("/api/financial/admin/reports/financial", {
      query: { ...query },
    }),

  exportFinancialReport: (query: { from?: string; to?: string } = {}) =>
    downloadWithAuth(
      `/api/financial/admin/reports/financial/export${buildQuery(query)}`,
      "ProCare-financial-report.csv",
    ),
};

function buildQuery(query: Record<string, string | undefined>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value) params.set(key, value);
  }
  const text = params.toString();
  return text ? `?${text}` : "";
}
