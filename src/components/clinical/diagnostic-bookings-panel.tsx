"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { FlaskConical, Loader2 } from "lucide-react";

import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { diagnosticsApi, type DiagnosticBookingStatus } from "@/lib/api/diagnostics";
import { formatCurrency } from "@/lib/utils";

const STATUS_LABEL: Record<DiagnosticBookingStatus, string> = {
  requested: "Requested",
  confirmed: "Confirmed",
  collection_scheduled: "Collection scheduled",
  sample_collected: "Sample collected",
  processing: "Processing",
  report_ready: "Report ready",
  cancelled: "Cancelled",
  collection_failed: "Collection failed",
};

const STATUS_TONE: Record<DiagnosticBookingStatus, string> = {
  requested: "border-warning/30 bg-warning/10 text-warning",
  confirmed: "border-mint-accent bg-soft-mint text-deep-teal",
  collection_scheduled: "border-info/30 bg-info/10 text-info",
  sample_collected: "border-info/30 bg-info/10 text-info",
  processing: "border-info/30 bg-info/10 text-info",
  report_ready: "border-mint-accent bg-soft-mint text-deep-teal",
  cancelled: "border-outline bg-surface-container text-on-surface-variant",
  collection_failed: "border-error/30 bg-error/10 text-error",
};

/**
 * Patient diagnostic bookings — existing medical records page-এ render হয়।
 * কেবল নিজের booking দেখায় (server-side ownership enforced)।
 */
export function DiagnosticBookingsPanel() {
  const queryClient = useQueryClient();

  const bookingsQuery = useQuery({
    queryKey: ["diagnostic-bookings", "me"],
    queryFn: () => diagnosticsApi.myBookings(),
    retry: false,
  });

  const cancelMutation = useMutation({
    mutationFn: (id: string) => diagnosticsApi.cancelBooking(id),
    onSuccess: () => {
      toast.success("Diagnostic booking cancelled.");
      void queryClient.invalidateQueries({ queryKey: ["diagnostic-bookings", "me"] });
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  });

  const bookings = bookingsQuery.data?.data ?? [];

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-col gap-0.5">
        <h2 className="flex items-center gap-2 font-display text-title-lg text-on-surface">
          <FlaskConical className="h-4 w-4 text-primary" aria-hidden="true" />
          Diagnostic bookings
        </h2>
        <p className="font-sans text-body-sm text-on-surface-variant">
          Laboratory and imaging tests you have booked.
        </p>
      </div>

      {bookingsQuery.isLoading ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-20 rounded-xl" />
          <Skeleton className="h-20 rounded-xl" />
        </div>
      ) : bookingsQuery.isError ? (
        <ErrorState
          message={getApiErrorMessage(bookingsQuery.error)}
          onRetry={() => void bookingsQuery.refetch()}
        />
      ) : bookings.length === 0 ? (
        <EmptyState
          title="No diagnostic bookings yet"
          description="Browse diagnostic tests on the facility directory to book one."
        />
      ) : (
        <ul className="flex flex-col gap-3">
          {bookings.map((booking) => {
            const canCancel = booking.status === "requested" || booking.status === "confirmed";
            return (
              <li
                key={booking.id}
                className="flex flex-col gap-2 rounded-xl border border-outline bg-surface p-4 shadow-soft"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-display text-title-md text-on-surface">
                    {booking.serviceName}
                  </span>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 font-sans text-label-md ${STATUS_TONE[booking.status]}`}
                  >
                    {STATUS_LABEL[booking.status]}
                  </span>
                </div>
                <span className="font-sans text-body-sm text-on-surface-variant">
                  {booking.facilityName} • {booking.localDate} {booking.start} •{" "}
                  {booking.collectionMode === "home_collection" ? "Home collection" : "Facility visit"}
                </span>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-sans text-label-md tabular-nums text-deep-teal">
                    {formatCurrency(booking.price + booking.collectionCharge)} • {booking.reference}
                  </span>
                  {canCancel ? (
                    <button
                      type="button"
                      onClick={() => cancelMutation.mutate(booking.id)}
                      disabled={cancelMutation.isPending}
                      className="inline-flex items-center gap-1.5 rounded-full border border-outline px-4 py-1.5 font-sans text-label-md text-on-surface transition-colors hover:bg-surface-container disabled:opacity-60"
                    >
                      {cancelMutation.isPending ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      ) : null}
                      Cancel
                    </button>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
