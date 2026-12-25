"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { RotateCcw } from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FormField } from "@/components/ui/form-field";
import { getApiErrorMessage } from "@/lib/api/client";
import { financialApi } from "@/lib/api/financial";
import { formatCurrency } from "@/lib/utils";

/** Verified paid transaction-এর জন্য refund request dialog। */
export function RefundRequestButton({
  paymentId,
  amount,
  currency,
  className,
}: {
  paymentId: string;
  amount: number;
  currency: string;
  className?: string;
}) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [refundAmount, setRefundAmount] = useState(String(amount));
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () =>
      financialApi.requestRefund({
        paymentId,
        amount: Number(refundAmount),
        reason: reason.trim(),
      }),
    onSuccess: () => {
      toast.success("Refund request submitted for review.");
      setOpen(false);
      setReason("");
      setError(null);
      void queryClient.invalidateQueries({ queryKey: ["patient-refunds"] });
    },
    onError: (err) => {
      const message = getApiErrorMessage(err);
      setError(message);
      toast.error(message);
    },
  });

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const parsed = Number(refundAmount);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setError("Enter a valid refund amount.");
      return;
    }
    if (parsed > amount) {
      setError("Refund amount cannot exceed the paid amount.");
      return;
    }
    if (reason.trim().length < 3) {
      setError("Please provide a reason of at least 3 characters.");
      return;
    }
    setError(null);
    mutation.mutate();
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={
          className ??
          "inline-flex items-center gap-1.5 rounded-full border border-outline px-4 py-1.5 font-sans text-label-md text-on-surface transition-colors hover:bg-surface-container"
        }
      >
        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
        Request Refund
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Request a Refund</DialogTitle>
            <DialogDescription>
              Refund requests are reviewed by an administrator. Approved refunds are processed
              through the payment provider.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="flex flex-col gap-3" noValidate>
            <FormField
              id="refund-amount"
              label="Refund amount"
              required
              hint={`Paid amount: ${formatCurrency(amount, currency)}`}
            >
              <input
                id="refund-amount"
                type="number"
                min={1}
                max={amount}
                step="0.01"
                value={refundAmount}
                onChange={(event) => setRefundAmount(event.target.value)}
                className="rounded-lg border border-outline bg-surface px-3 py-2 font-sans text-body-sm tabular-nums text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </FormField>
            <FormField id="refund-reason" label="Reason" required>
              <textarea
                id="refund-reason"
                rows={3}
                maxLength={500}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                className="rounded-lg border border-outline bg-surface px-3 py-2 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </FormField>

            {error ? (
              <div role="alert" className="rounded-lg border border-error/40 bg-surface px-3 py-2">
                <span className="font-sans text-body-sm text-error">{error}</span>
              </div>
            ) : null}

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-full border border-outline px-4 py-2 font-sans text-label-md text-on-surface"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={mutation.isPending}
                className="rounded-full bg-deep-teal px-4 py-2 font-sans text-label-md text-on-primary disabled:opacity-60"
              >
                {mutation.isPending ? "Submitting…" : "Submit Request"}
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
