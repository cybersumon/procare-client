"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { FileText } from "lucide-react";

import { InvoiceView } from "@/components/financial/invoice-view";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { financialApi } from "@/lib/api/financial";

/** Invoice/receipt dialog — server-issued immutable snapshot দেখায়। */
export function InvoiceDialogButton({
  appointmentId,
  label = "Invoice",
  className,
}: {
  appointmentId: string;
  label?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);

  const invoiceQuery = useQuery({
    queryKey: ["invoice", appointmentId],
    queryFn: () => financialApi.invoice(appointmentId),
    enabled: open,
    retry: false,
  });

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
        <FileText className="h-3.5 w-3.5" aria-hidden="true" />
        {label}
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[88vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Invoice &amp; Receipt</DialogTitle>
            <DialogDescription>
              Server-issued billing record. A paid receipt is only shown for gateway-verified
              payments.
            </DialogDescription>
          </DialogHeader>

          {invoiceQuery.isLoading ? (
            <Skeleton className="h-64 w-full rounded-xl" />
          ) : invoiceQuery.isError ? (
            <ErrorState
              message={getApiErrorMessage(invoiceQuery.error)}
              onRetry={() => void invoiceQuery.refetch()}
            />
          ) : invoiceQuery.data ? (
            <InvoiceView invoice={invoiceQuery.data.data} />
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
