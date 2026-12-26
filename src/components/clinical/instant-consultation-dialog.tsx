"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { Clock, Loader2, Video, XCircle } from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { getApiErrorMessage } from "@/lib/api/client";
import {
  instantConsultationsApi,
  type InstantRequest,
} from "@/lib/api/instant-consultations";
import { useAuth } from "@/lib/auth/session";
import { formatCurrency } from "@/lib/utils";

const STATUS_LABEL: Record<InstantRequest["status"], string> = {
  pending: "Waiting for doctor",
  accepted: "Doctor accepted",
  rejected: "Declined by doctor",
  cancelled: "Cancelled",
  expired: "Expired",
  completed: "Completed",
};

const STATUS_TONE: Record<InstantRequest["status"], string> = {
  pending: "border-warning/30 bg-warning/10 text-warning",
  accepted: "border-mint-accent bg-soft-mint text-deep-teal",
  rejected: "border-error/30 bg-error/10 text-error",
  cancelled: "border-outline bg-surface-container text-on-surface-variant",
  expired: "border-outline bg-surface-container text-on-surface-variant",
  completed: "border-outline bg-surface-container text-on-surface-variant",
};

/**
 * Instant consultation modal — existing doctor card থেকে খোলা হয়।
 * "Available Now" কেবল backend-verified accepting অবস্থাতেই দেখানো হয়।
 * Polling 5 সেকেন্ডে status আপডেট করে (নতুন infrastructure ছাড়াই)।
 */
export function InstantConsultationDialog({
  doctorId,
  doctorName,
  open,
  onOpenChange,
}: {
  doctorId: string;
  doctorName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState<string | null>(null);

  const availabilityQuery = useQuery({
    queryKey: ["instant-availability", doctorId],
    queryFn: () => instantConsultationsApi.availability(doctorId),
    enabled: open && Boolean(doctorId),
    refetchInterval: open ? 10_000 : false,
  });

  const mineQuery = useQuery({
    queryKey: ["instant-requests", "mine"],
    queryFn: () => instantConsultationsApi.mine(),
    enabled: open && Boolean(user),
    refetchInterval: open ? 5_000 : false,
  });

  const availability = availabilityQuery.data?.data;
  const myRequest = (mineQuery.data?.data ?? []).find(
    (request) =>
      request.doctorId === doctorId &&
      (request.status === "pending" || request.status === "accepted"),
  );

  const createMutation = useMutation({
    mutationFn: () => instantConsultationsApi.create({ doctorId, reason: reason.trim() }),
    onSuccess: () => {
      setReason("");
      setReasonError(null);
      toast.success("Instant consultation request sent.");
      void queryClient.invalidateQueries({ queryKey: ["instant-requests", "mine"] });
      void queryClient.invalidateQueries({ queryKey: ["instant-availability", doctorId] });
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error));
      void queryClient.invalidateQueries({ queryKey: ["instant-requests", "mine"] });
    },
  });

  const cancelMutation = useMutation({
    mutationFn: (id: string) => instantConsultationsApi.cancel(id),
    onSuccess: () => {
      toast.success("Request cancelled.");
      void queryClient.invalidateQueries({ queryKey: ["instant-requests", "mine"] });
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  });

  const handleSubmit = () => {
    setReasonError(null);
    if (reason.trim().length < 3) {
      setReasonError("Please describe your concern in at least 3 characters.");
      return;
    }
    createMutation.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Video className="h-5 w-5 text-primary" aria-hidden="true" />
            Instant consultation
          </DialogTitle>
          <DialogDescription>
            Request an immediate online consultation with {doctorName}.
          </DialogDescription>
        </DialogHeader>

        {availabilityQuery.isLoading ? (
          <div className="flex items-center gap-2 py-6 font-sans text-body-sm text-on-surface-variant">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Checking availability…
          </div>
        ) : availabilityQuery.isError ? (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 font-sans text-body-sm text-red-700">
            {getApiErrorMessage(availabilityQuery.error)}
          </p>
        ) : !availability?.accepting ? (
          <div className="flex flex-col gap-2 rounded-lg border border-outline bg-background p-4">
            <span className="font-sans text-label-lg text-on-surface">
              Not accepting instant consultations
            </span>
            <span className="font-sans text-body-sm text-on-surface-variant">
              {availability?.eligible
                ? "This doctor has not enabled instant consultation right now. You can still book a scheduled appointment."
                : "This doctor is not eligible for instant consultation."}
            </span>
          </div>
        ) : myRequest ? (
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <span
                className={`rounded-full border px-3 py-1 font-sans text-label-md ${STATUS_TONE[myRequest.status]}`}
              >
                {STATUS_LABEL[myRequest.status]}
              </span>
              <span className="font-sans text-label-md tabular-nums text-on-surface-variant">
                {myRequest.reference}
              </span>
            </div>
            {myRequest.status === "pending" ? (
              <div className="flex flex-col gap-1 rounded-lg border border-outline bg-background p-3">
                <span className="inline-flex items-center gap-1.5 font-sans text-label-md text-on-surface">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  {myRequest.queuePosition
                    ? `Queue position: ${myRequest.queuePosition}`
                    : "Waiting for the doctor to respond"}
                </span>
                <span className="font-sans text-body-sm text-on-surface-variant">
                  Requests expire automatically after 5 minutes. This page updates every 5 seconds.
                </span>
              </div>
            ) : (
              <div className="flex flex-col gap-1 rounded-lg border border-mint-accent bg-soft-mint p-3">
                <span className="font-sans text-label-lg text-deep-teal">
                  The doctor accepted your request
                </span>
                <span className="font-sans text-body-sm text-on-surface-variant">
                  Consultation fee: {formatCurrency(myRequest.fee)}. Payment and appointment
                  confirmation follow the standard booking flow.
                </span>
              </div>
            )}
            <DialogFooter>
              <button
                type="button"
                onClick={() => cancelMutation.mutate(myRequest.id)}
                disabled={cancelMutation.isPending}
                className="inline-flex items-center justify-center gap-1.5 rounded-full border border-outline px-5 py-2.5 font-sans text-label-lg text-on-surface transition-colors hover:bg-surface-container disabled:opacity-60"
              >
                <XCircle className="h-4 w-4" aria-hidden="true" />
                {cancelMutation.isPending ? "Cancelling…" : "Cancel request"}
              </button>
            </DialogFooter>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2 rounded-lg border border-mint-accent bg-soft-mint px-3 py-2">
              <span className="font-sans text-label-md text-deep-teal">
                Accepting now • {availability.capacity - availability.activeAccepted} slot
                {availability.capacity - availability.activeAccepted === 1 ? "" : "s"} left
              </span>
              <span className="font-display text-title-md tabular-nums text-deep-teal">
                {formatCurrency(availability.fee)}
              </span>
            </div>
            <label className="flex flex-col gap-1.5">
              <span className="font-sans text-label-lg text-on-surface">
                Reason for consultation
              </span>
              <textarea
                rows={3}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder="Briefly describe your symptoms"
                aria-invalid={Boolean(reasonError)}
                className="w-full rounded-md border border-outline bg-background px-4 py-2.5 font-sans text-body-md text-on-surface focus:outline-none focus:ring-2 focus:ring-primary aria-invalid:border-error"
              />
              {reasonError ? (
                <p role="alert" className="font-sans text-body-sm text-error">
                  {reasonError}
                </p>
              ) : null}
            </label>
            <DialogFooter>
              <button
                type="button"
                onClick={handleSubmit}
                disabled={createMutation.isPending}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-deep-teal px-6 py-2.5 font-sans text-label-lg text-on-primary transition-colors hover:bg-primary disabled:opacity-60"
              >
                {createMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : null}
                {createMutation.isPending ? "Sending…" : "Send request"}
              </button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
