"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { AlertTriangle, Download, Percent, RefreshCw } from "lucide-react";

import { PatientStatusPill } from "@/components/patient/patient-ui";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { FormField } from "@/components/ui/form-field";
import { Pagination } from "@/components/ui/pagination";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import {
  financialApi,
  type ReconciliationItem,
  type Refund,
  type RefundStatus,
} from "@/lib/api/financial";
import { useAuth } from "@/lib/auth/session";
import { formatDhakaDateTime } from "@/lib/booking";
import { dhakaToday } from "@/lib/doctor";
import {
  REFUND_STATUS_LABELS,
  nextRefundStatuses,
  refundStatusTone,
  resolveDateRangePreset,
} from "@/lib/financial";
import { formatCurrency } from "@/lib/utils";

type Tab = "reports" | "commission" | "refunds" | "reconciliation";

const TABS: Array<{ key: Tab; label: string }> = [
  { key: "reports", label: "Financial Reports" },
  { key: "commission", label: "Commission" },
  { key: "refunds", label: "Refunds" },
  { key: "reconciliation", label: "Reconciliation" },
];

export default function AdminFinancePage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const today = dhakaToday();
  const [tab, setTab] = useState<Tab>("reports");

  // Reports
  const [reportRange, setReportRange] = useState<"30d" | "90d" | "ytd" | "all">("30d");
  const reportFilters = useMemo(() => resolveDateRangePreset(reportRange, today), [reportRange, today]);

  // Commission
  const [commissionPercentage, setCommissionPercentage] = useState("10");
  const [commissionFixed, setCommissionFixed] = useState("0");
  const [commissionNote, setCommissionNote] = useState("");
  const [commissionError, setCommissionError] = useState<string | null>(null);

  // Refunds
  const [refundStatus, setRefundStatus] = useState("");
  const [refundPage, setRefundPage] = useState(1);
  const [reviewTarget, setReviewTarget] = useState<{ refund: Refund; decision: "approve" | "reject" } | null>(null);
  const [reviewNote, setReviewNote] = useState("");


  // Reconciliation
  const [reconPage, setReconPage] = useState(1);
  const [actionTarget, setActionTarget] = useState<{ item: ReconciliationItem; action: string } | null>(null);
  const [actionReason, setActionReason] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);

  const isAdmin = user?.role === "admin";

  const reportQuery = useQuery({
    queryKey: ["admin-financial-report", reportRange],
    queryFn: () => financialApi.financialReport(reportFilters),
    enabled: isAdmin && tab === "reports",
    retry: false,
  });

  const commissionQuery = useQuery({
    queryKey: ["admin-commission-configs"],
    queryFn: () => financialApi.commissionConfigs(),
    enabled: isAdmin && tab === "commission",
    retry: false,
  });

  const refundsQuery = useQuery({
    queryKey: ["admin-refunds", refundStatus, refundPage],
    queryFn: () =>
      financialApi.refunds({
        ...(refundStatus ? { status: refundStatus } : {}),
        page: refundPage,
        limit: 10,
      }),
    enabled: isAdmin && tab === "refunds",
    retry: false,
  });

  const reconciliationQuery = useQuery({
    queryKey: ["admin-reconciliation", reconPage],
    queryFn: () => financialApi.reconciliation({ page: reconPage, limit: 10 }),
    enabled: isAdmin && tab === "reconciliation",
    retry: false,
  });

  const createCommissionMutation = useMutation({
    mutationFn: () =>
      financialApi.createCommissionConfig({
        percentage: Number(commissionPercentage),
        fixed: Number(commissionFixed || 0),
        note: commissionNote.trim() || undefined,
      }),
    onSuccess: () => {
      toast.success("Commission configuration saved.");
      setCommissionError(null);
      setCommissionNote("");
      void queryClient.invalidateQueries({ queryKey: ["admin-commission-configs"] });
    },
    onError: (error) => {
      const message = getApiErrorMessage(error);
      setCommissionError(message);
      toast.error(message);
    },
  });

  const reviewRefundMutation = useMutation({
    mutationFn: (input: { id: string; decision: "approve" | "reject"; note?: string }) =>
      financialApi.reviewRefund(input.id, { decision: input.decision, note: input.note }),
    onSuccess: () => {
      toast.success("Refund review recorded.");
      setReviewTarget(null);
      setReviewNote("");
      void queryClient.invalidateQueries({ queryKey: ["admin-refunds"] });
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  });

  const markProcessingMutation = useMutation({
    mutationFn: (id: string) =>
      financialApi.updateRefundStatus(id, {
        status: "processing",
        note: "Provider refund verification unavailable. Refund remains in manual/provider processing until independently verified.",
      }),
    onSuccess: () => {
      toast.success("Refund moved to manual/provider processing.");
      void queryClient.invalidateQueries({ queryKey: ["admin-refunds"] });
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  });

  const reconciliationActionMutation = useMutation({
    mutationFn: (input: { paymentId: string; action: string; reason: string }) =>
      financialApi.reconciliationAction(input.paymentId, {
        action: input.action,
        reason: input.reason,
      }),
    onSuccess: () => {
      toast.success("Reconciliation action recorded.");
      setActionTarget(null);
      setActionReason("");
      setActionError(null);
      void queryClient.invalidateQueries({ queryKey: ["admin-reconciliation"] });
    },
    onError: (error) => {
      const message = getApiErrorMessage(error);
      setActionError(message);
      toast.error(message);
    },
  });

  const retryVerificationMutation = useMutation({
    mutationFn: (paymentId: string) => financialApi.retryVerification(paymentId),
    onSuccess: (result) => {
      toast.success(
        result.data.verified
          ? "Gateway verification confirmed."
          : `Gateway verification not confirmed (${result.data.gatewayStatus}).`,
      );
      void queryClient.invalidateQueries({ queryKey: ["admin-reconciliation"] });
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  });

  const handleExportReport = async () => {
    try {
      await financialApi.exportFinancialReport(reportFilters);
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    }
  };

  const handleSaveCommission = (event: React.FormEvent) => {
    event.preventDefault();
    const percentage = Number(commissionPercentage);
    const fixed = Number(commissionFixed || 0);
    if (!Number.isFinite(percentage) || percentage < 0 || percentage > 100) {
      setCommissionError("Percentage must be between 0 and 100.");
      return;
    }
    if (!Number.isFinite(fixed) || fixed < 0 || fixed > 100_000) {
      setCommissionError("Fixed commission must be between 0 and 100,000.");
      return;
    }
    setCommissionError(null);
    createCommissionMutation.mutate();
  };

  if (user && user.role !== "admin") {
    return <ErrorState message="This page is available to administrators only." />;
  }

  const report = reportQuery.data?.data;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
          Financial Management
        </h1>
        <p className="font-sans text-body-md text-on-surface-variant">
          Verified revenue reports, platform commission, refunds and payment reconciliation.
        </p>
      </div>

      <div
        className="flex w-fit items-center gap-1 overflow-x-auto rounded-full border border-outline bg-surface p-1"
        role="tablist"
        aria-label="Financial management sections"
      >
        {TABS.map((item) => {
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.key)}
              className={`shrink-0 rounded-full px-4 py-1.5 font-sans text-label-md transition-colors ${
                active
                  ? "bg-deep-teal text-on-primary"
                  : "text-on-surface-variant hover:text-on-surface"
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* ── Reports ── */}
      {tab === "reports" ? (
        <section className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <select
              value={reportRange}
              onChange={(event) =>
                setReportRange(event.target.value as "30d" | "90d" | "ytd" | "all")
              }
              aria-label="Report date range"
              className="rounded-full border border-outline bg-surface px-4 py-2 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
            >
              <option value="30d">Last 30 days</option>
              <option value="90d">Last 90 days</option>
              <option value="ytd">Year to date</option>
              <option value="all">All time</option>
            </select>
            <button
              type="button"
              onClick={() => void handleExportReport()}
              className="inline-flex items-center gap-1.5 rounded-full border border-outline px-4 py-2 font-sans text-label-md text-on-surface transition-colors hover:bg-surface-container"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export CSV
            </button>
          </div>

          {reportQuery.isLoading ? (
            <Skeleton className="h-56 w-full rounded-xl" />
          ) : reportQuery.isError ? (
            <ErrorState
              message={getApiErrorMessage(reportQuery.error)}
              onRetry={() => void reportQuery.refetch()}
            />
          ) : report ? (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="flex flex-col gap-1 rounded-xl border border-outline bg-surface p-5">
                  <span className="font-sans text-body-sm text-on-surface-variant">
                    Verified Gross Revenue
                  </span>
                  <span className="font-display text-headline-md tabular-nums text-deep-teal">
                    {formatCurrency(report.verifiedGross, report.currency)}
                  </span>
                  <span className="font-sans text-body-sm text-on-surface-variant">
                    {report.paidCount} paid transaction{report.paidCount === 1 ? "" : "s"}
                  </span>
                </div>
                <div className="flex flex-col gap-1 rounded-xl border border-outline bg-surface p-5">
                  <span className="font-sans text-body-sm text-on-surface-variant">
                    Completed Refunds
                  </span>
                  <span className="font-display text-headline-md tabular-nums text-on-surface">
                    {formatCurrency(report.completedRefunds, report.currency)}
                  </span>
                </div>
                <div className="flex flex-col gap-1 rounded-xl border border-outline bg-surface p-5">
                  <span className="font-sans text-body-sm text-on-surface-variant">Net Revenue</span>
                  <span className="font-display text-headline-md tabular-nums text-deep-teal">
                    {formatCurrency(report.netRevenue, report.currency)}
                  </span>
                </div>
                <div className="flex flex-col gap-1 rounded-xl border border-outline bg-surface p-5">
                  <span className="font-sans text-body-sm text-on-surface-variant">
                    Platform Commission
                  </span>
                  <span className="font-display text-headline-md tabular-nums text-on-surface">
                    {report.commissionAvailable && report.commission !== null
                      ? formatCurrency(report.commission, report.currency)
                      : "Unavailable"}
                  </span>
                  {!report.commissionAvailable ? (
                    <span className="font-sans text-body-sm text-on-surface-variant">
                      No commission snapshot on historical payments
                    </span>
                  ) : null}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="overflow-hidden rounded-xl border border-outline bg-surface">
                  <h2 className="border-b border-outline px-5 py-3 font-display text-title-md text-on-surface">
                    Payment Status Breakdown
                  </h2>
                  {report.statusBreakdown.length === 0 ? (
                    <EmptyState title="No transactions" />
                  ) : (
                    <table className="w-full text-left font-sans text-body-sm">
                      <thead className="border-b border-outline bg-background text-label-md text-on-surface-variant">
                        <tr>
                          <th className="px-5 py-2">Status</th>
                          <th className="px-5 py-2 text-right">Count</th>
                          <th className="px-5 py-2 text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-outline">
                        {report.statusBreakdown.map((row) => (
                          <tr key={row.status}>
                            <td className="px-5 py-2 text-on-surface">{row.status}</td>
                            <td className="px-5 py-2 text-right tabular-nums text-on-surface">
                              {row.count}
                            </td>
                            <td className="px-5 py-2 text-right tabular-nums text-on-surface">
                              {formatCurrency(row.amount, report.currency)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>

                <div className="overflow-hidden rounded-xl border border-outline bg-surface">
                  <h2 className="border-b border-outline px-5 py-3 font-display text-title-md text-on-surface">
                    Facility Breakdown
                  </h2>
                  {report.facilityBreakdown.length === 0 ? (
                    <EmptyState title="No facility revenue" />
                  ) : (
                    <table className="w-full text-left font-sans text-body-sm">
                      <thead className="border-b border-outline bg-background text-label-md text-on-surface-variant">
                        <tr>
                          <th className="px-5 py-2">Facility</th>
                          <th className="px-5 py-2 text-right">Gross</th>
                          <th className="px-5 py-2 text-right">Refunds</th>
                          <th className="px-5 py-2 text-right">Net</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-outline">
                        {report.facilityBreakdown.map((row) => (
                          <tr key={row.facilityId ?? "chamber"}>
                            <td className="px-5 py-2 text-on-surface">
                              {row.facilityId ?? "Doctor's chamber"}
                            </td>
                            <td className="px-5 py-2 text-right tabular-nums text-on-surface">
                              {formatCurrency(row.gross, report.currency)}
                            </td>
                            <td className="px-5 py-2 text-right tabular-nums text-on-surface-variant">
                              {formatCurrency(row.refunds, report.currency)}
                            </td>
                            <td className="px-5 py-2 text-right tabular-nums text-deep-teal">
                              {formatCurrency(row.net, report.currency)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>

              <div className="overflow-hidden rounded-xl border border-outline bg-surface">
                <h2 className="border-b border-outline px-5 py-3 font-display text-title-md text-on-surface">
                  Doctor Earnings Breakdown
                </h2>
                {report.doctorBreakdown.length === 0 ? (
                  <EmptyState title="No doctor earnings" />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left font-sans text-body-sm">
                      <thead className="border-b border-outline bg-background text-label-md text-on-surface-variant">
                        <tr>
                          <th className="px-5 py-2">Doctor ID</th>
                          <th className="px-5 py-2 text-right">Gross</th>
                          <th className="px-5 py-2 text-right">Refunds</th>
                          <th className="px-5 py-2 text-right">Net</th>
                          <th className="px-5 py-2 text-right">Count</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-outline">
                        {report.doctorBreakdown.map((row) => (
                          <tr key={row.doctorId}>
                            <td className="px-5 py-2 font-mono text-xs text-on-surface-variant">
                              {row.doctorId}
                            </td>
                            <td className="px-5 py-2 text-right tabular-nums text-on-surface">
                              {formatCurrency(row.gross, report.currency)}
                            </td>
                            <td className="px-5 py-2 text-right tabular-nums text-on-surface-variant">
                              {formatCurrency(row.refunds, report.currency)}
                            </td>
                            <td className="px-5 py-2 text-right tabular-nums text-deep-teal">
                              {formatCurrency(row.net, report.currency)}
                            </td>
                            <td className="px-5 py-2 text-right tabular-nums text-on-surface">
                              {row.count}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          ) : null}
        </section>
      ) : null}

      {/* ── Commission ── */}
      {tab === "commission" ? (
        <section className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleSaveCommission}
            className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-5 lg:col-span-5"
            noValidate
          >
            <div className="flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-soft-mint text-deep-teal">
                <Percent className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-display text-title-md text-on-surface">
                  Platform Commission
                </h2>
                <p className="font-sans text-body-sm text-on-surface-variant">
                  Applies to future verified payments only. Historical snapshots are never changed.
                </p>
              </div>
            </div>

            <FormField id="commission-percentage" label="Percentage (%)" required>
              <input
                id="commission-percentage"
                type="number"
                min={0}
                max={100}
                step="0.01"
                value={commissionPercentage}
                onChange={(event) => setCommissionPercentage(event.target.value)}
                className="rounded-lg border border-outline bg-surface px-3 py-2 font-sans text-body-sm tabular-nums text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </FormField>
            <FormField id="commission-fixed" label="Fixed per transaction (BDT)" hint="Optional">
              <input
                id="commission-fixed"
                type="number"
                min={0}
                max={100000}
                step="1"
                value={commissionFixed}
                onChange={(event) => setCommissionFixed(event.target.value)}
                className="rounded-lg border border-outline bg-surface px-3 py-2 font-sans text-body-sm tabular-nums text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </FormField>
            <FormField id="commission-note" label="Note" hint="Optional">
              <input
                id="commission-note"
                type="text"
                maxLength={300}
                value={commissionNote}
                onChange={(event) => setCommissionNote(event.target.value)}
                className="rounded-lg border border-outline bg-surface px-3 py-2 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </FormField>

            {commissionError ? (
              <div role="alert" className="rounded-lg border border-error/40 bg-surface px-3 py-2">
                <span className="font-sans text-body-sm text-error">{commissionError}</span>
              </div>
            ) : null}

            <button
              type="submit"
              disabled={createCommissionMutation.isPending}
              className="rounded-full bg-deep-teal px-4 py-2 font-sans text-label-md text-on-primary transition-colors hover:bg-primary disabled:opacity-60"
            >
              {createCommissionMutation.isPending ? "Saving…" : "Save Commission Config"}
            </button>
          </form>

          <div className="flex flex-col gap-3 lg:col-span-7">
            {commissionQuery.isLoading ? (
              <Skeleton className="h-40 w-full rounded-xl" />
            ) : commissionQuery.isError ? (
              <ErrorState
                message={getApiErrorMessage(commissionQuery.error)}
                onRetry={() => void commissionQuery.refetch()}
              />
            ) : (commissionQuery.data?.data ?? []).length === 0 ? (
              <EmptyState
                title="No commission configuration"
                description="Create a configuration to snapshot commission on future verified payments."
              />
            ) : (
              <div className="overflow-hidden rounded-xl border border-outline bg-surface">
                <table className="w-full text-left font-sans text-body-sm">
                  <thead className="border-b border-outline bg-background text-label-md text-on-surface-variant">
                    <tr>
                      <th className="px-4 py-2">Percentage</th>
                      <th className="px-4 py-2">Fixed</th>
                      <th className="px-4 py-2">Effective from</th>
                      <th className="px-4 py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline">
                    {(commissionQuery.data?.data ?? []).map((config) => (
                      <tr key={config.id}>
                        <td className="px-4 py-2 tabular-nums text-on-surface">
                          {config.percentage}%
                        </td>
                        <td className="px-4 py-2 tabular-nums text-on-surface">
                          {formatCurrency(config.fixed)}
                        </td>
                        <td className="px-4 py-2 tabular-nums text-on-surface-variant">
                          {formatDhakaDateTime(config.effectiveFrom)}
                        </td>
                        <td className="px-4 py-2">
                          <PatientStatusPill
                            label={config.active ? "Active" : "Historical"}
                            tone={config.active ? "success" : "muted"}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      ) : null}

      {/* ── Refunds ── */}
      {tab === "refunds" ? (
        <section className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <select
              value={refundStatus}
              onChange={(event) => {
                setRefundStatus(event.target.value);
                setRefundPage(1);
              }}
              aria-label="Filter refunds by status"
              className="rounded-full border border-outline bg-surface px-4 py-2 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
            >
              <option value="">All statuses</option>
              {(Object.keys(REFUND_STATUS_LABELS) as RefundStatus[]).map((status) => (
                <option key={status} value={status}>
                  {REFUND_STATUS_LABELS[status]}
                </option>
              ))}
            </select>
          </div>

          {refundsQuery.isLoading ? (
            <Skeleton className="h-40 w-full rounded-xl" />
          ) : refundsQuery.isError ? (
            <ErrorState
              message={getApiErrorMessage(refundsQuery.error)}
              onRetry={() => void refundsQuery.refetch()}
            />
          ) : (refundsQuery.data?.data ?? []).length === 0 ? (
            <EmptyState
              title="No refund requests"
              description="Patient refund requests will appear here for review."
            />
          ) : (
            <>
              <div className="flex flex-col gap-3">
                {(refundsQuery.data?.data ?? []).map((refund) => (
                  <article
                    key={refund.id}
                    className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex flex-col gap-0.5">
                        <span className="font-sans text-label-lg tabular-nums text-on-surface">
                          {refund.refundReference}
                        </span>
                        <span className="font-sans text-body-sm text-on-surface-variant">
                          {refund.reason}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-display text-title-md tabular-nums text-on-surface">
                          {formatCurrency(Number(refund.amount), refund.currency)}
                        </span>
                        <PatientStatusPill
                          label={REFUND_STATUS_LABELS[refund.status]}
                          tone={refundStatusTone(refund.status)}
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {refund.status === "pending" ? (
                        <>
                          <button
                            type="button"
                            onClick={() => setReviewTarget({ refund, decision: "approve" })}
                            className="rounded-full bg-deep-teal px-4 py-1.5 font-sans text-label-md text-on-primary"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => setReviewTarget({ refund, decision: "reject" })}
                            className="rounded-full border border-error/40 px-4 py-1.5 font-sans text-label-md text-error"
                          >
                            Reject
                          </button>
                        </>
                      ) : null}
                      {refund.status === "approved" ? (
                        <button
                          type="button"
                          onClick={() => markProcessingMutation.mutate(refund.id)}
                          disabled={markProcessingMutation.isPending}
                          className="rounded-full border border-outline px-4 py-1.5 font-sans text-label-md text-on-surface disabled:opacity-60"
                        >
                          Move to Provider Processing
                        </button>
                      ) : null}
                      {refund.status === "processing" ? (
                        <span className="font-sans text-body-sm text-on-surface-variant">
                          Manual/provider processing — completion requires trusted provider
                          verification, which is not available.
                        </span>
                      ) : null}
                      {nextRefundStatuses(refund.status).length === 0 ? (
                        <span className="font-sans text-body-sm text-on-surface-variant">
                          Final state
                        </span>
                      ) : null}
                    </div>
                  </article>
                ))}
              </div>
              <Pagination
                page={refundPage}
                limit={refundsQuery.data?.limit ?? 10}
                total={refundsQuery.data?.total ?? 0}
                onPageChange={setRefundPage}
              />
            </>
          )}
        </section>
      ) : null}

      {/* ── Reconciliation ── */}
      {tab === "reconciliation" ? (
        <section className="flex flex-col gap-4">
          {reconciliationQuery.isLoading ? (
            <Skeleton className="h-40 w-full rounded-xl" />
          ) : reconciliationQuery.isError ? (
            <ErrorState
              message={getApiErrorMessage(reconciliationQuery.error)}
              onRetry={() => void reconciliationQuery.refetch()}
            />
          ) : (reconciliationQuery.data?.data ?? []).length === 0 ? (
            <EmptyState
              title="No reconciliation required"
              description="Flagged or review transactions will appear here for investigation."
            />
          ) : (
            <>
              <div className="flex flex-col gap-3">
                {(reconciliationQuery.data?.data ?? []).map((item) => (
                  <article
                    key={item.id}
                    className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex flex-col gap-0.5">
                        <span className="font-sans text-label-lg tabular-nums text-on-surface">
                          {item.tranId ?? item.id}
                        </span>
                        <span className="font-sans text-body-sm text-on-surface-variant">
                          {item.bookingReference ?? "—"} • {item.paymentStatus ?? "unknown"}
                        </span>
                        {item.mismatch ? (
                          <span className="inline-flex items-center gap-1 font-sans text-body-sm text-error">
                            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                            {item.mismatch}
                          </span>
                        ) : null}
                        {item.duplicateTranIds.length > 0 ? (
                          <span className="font-sans text-body-sm text-error">
                            Duplicate gateway transaction detected
                          </span>
                        ) : null}
                      </div>
                      <span className="font-display text-title-md tabular-nums text-on-surface">
                        {formatCurrency(item.amount, item.currency)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          retryVerificationMutation.mutate(item.id)
                        }
                        disabled={retryVerificationMutation.isPending}
                        className="inline-flex items-center gap-1.5 rounded-full border border-outline px-4 py-1.5 font-sans text-label-md text-on-surface disabled:opacity-60"
                      >
                        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                        Retry Verification
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActionTarget({ item, action: "note" });
                          setActionReason("");
                          setActionError(null);
                        }}
                        className="rounded-full border border-outline px-4 py-1.5 font-sans text-label-md text-on-surface"
                      >
                        Add Note
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActionTarget({ item, action: "resolve" });
                          setActionReason("");
                          setActionError(null);
                        }}
                        className="rounded-full bg-deep-teal px-4 py-1.5 font-sans text-label-md text-on-primary"
                      >
                        Resolve
                      </button>
                    </div>
                  </article>
                ))}
              </div>
              <Pagination
                page={reconPage}
                limit={reconciliationQuery.data?.limit ?? 10}
                total={reconciliationQuery.data?.total ?? 0}
                onPageChange={setReconPage}
              />
            </>
          )}
        </section>
      ) : null}

      {/* Refund review confirm */}
      <ConfirmDialog
        open={Boolean(reviewTarget)}
        onOpenChange={(open) => {
          if (!open) setReviewTarget(null);
        }}
        title={reviewTarget?.decision === "approve" ? "Approve refund" : "Reject refund"}
        description={
          reviewTarget
            ? `${reviewTarget.decision === "approve" ? "Approve" : "Reject"} refund ${reviewTarget.refund.refundReference} for ${formatCurrency(Number(reviewTarget.refund.amount), reviewTarget.refund.currency)}?`
            : ""
        }
        confirmLabel={reviewTarget?.decision === "approve" ? "Approve" : "Reject"}
        destructive={reviewTarget?.decision === "reject"}
        isPending={reviewRefundMutation.isPending}
        onConfirm={() => {
          if (!reviewTarget) return;
          reviewRefundMutation.mutate({
            id: reviewTarget.refund.id,
            decision: reviewTarget.decision,
            note: reviewNote.trim() || undefined,
          });
        }}
      />

      {/* Reconciliation action dialog */}
      {actionTarget ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-midnight-navy/50 p-4 backdrop-blur-sm">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Reconciliation action"
            className="flex w-full max-w-md flex-col gap-4 rounded-2xl border border-outline bg-surface p-5"
          >
            <h2 className="font-display text-title-lg text-on-surface">
              {actionTarget.action === "resolve" ? "Resolve Transaction" : "Add Investigation Note"}
            </h2>
            <p className="font-sans text-body-sm text-on-surface-variant">
              A reason is mandatory. Reconciliation actions never bypass gateway verification.
            </p>
            <FormField id="recon-reason" label="Reason" required>
              <textarea
                id="recon-reason"
                rows={3}
                value={actionReason}
                onChange={(event) => setActionReason(event.target.value)}
                className="rounded-lg border border-outline bg-surface px-3 py-2 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </FormField>
            {actionError ? (
              <div role="alert" className="rounded-lg border border-error/40 bg-surface px-3 py-2">
                <span className="font-sans text-body-sm text-error">{actionError}</span>
              </div>
            ) : null}
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setActionTarget(null)}
                className="rounded-full border border-outline px-4 py-2 font-sans text-label-md text-on-surface"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={reconciliationActionMutation.isPending || actionReason.trim().length < 3}
                onClick={() =>
                  reconciliationActionMutation.mutate({
                    paymentId: actionTarget.item.id,
                    action: actionTarget.action,
                    reason: actionReason.trim(),
                  })
                }
                className="rounded-full bg-deep-teal px-4 py-2 font-sans text-label-md text-on-primary disabled:opacity-60"
              >
                {reconciliationActionMutation.isPending ? "Saving…" : "Save Action"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
