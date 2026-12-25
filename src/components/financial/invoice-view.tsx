"use client";

import { Printer } from "lucide-react";

import type { Invoice } from "@/lib/api/financial";
import { formatDhakaDateTime } from "@/lib/booking";

/** Invoice/receipt প্রিন্ট-উপযোগী ভিউ — `#invoice-print-area` scoped print CSS ব্যবহার করে। */
export function InvoiceView({ invoice }: { invoice: Invoice }) {
  const isPaid = invoice.status === "paid";

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-end">
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 rounded-full border border-outline bg-surface px-4 py-2 font-sans text-label-md text-on-surface transition-colors hover:bg-surface-container"
        >
          <Printer className="h-4 w-4" aria-hidden="true" />
          Print / Save as PDF
        </button>
      </div>

      <div
        id="invoice-print-area"
        className="flex flex-col gap-5 rounded-xl border border-outline bg-surface p-6"
      >
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-outline pb-4">
          <div className="flex flex-col gap-1">
            <span className="font-display text-title-lg text-deep-teal">ProCare</span>
            <span className="font-sans text-body-sm text-on-surface-variant">
              Healthcare consultation billing
            </span>
          </div>
          <div className="flex flex-col items-end gap-0.5">
            <span className="font-display text-title-md text-on-surface">
              {isPaid ? "Payment Receipt" : "Invoice"}
            </span>
            <span className="font-sans text-label-md tabular-nums text-on-surface-variant">
              {invoice.invoiceNumber}
            </span>
            <span className="font-sans text-body-sm tabular-nums text-on-surface-variant">
              Issued {formatDhakaDateTime(invoice.issuedAt)}
            </span>
          </div>
        </div>

        {/* Parties */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <span className="font-sans text-label-md uppercase tracking-wide text-on-surface-variant">
              Billed to
            </span>
            <span className="font-sans text-body-md text-on-surface">{invoice.patient.name}</span>
            {invoice.patient.email ? (
              <span className="font-sans text-body-sm text-on-surface-variant">
                {invoice.patient.email}
              </span>
            ) : null}
          </div>
          <div className="flex flex-col gap-1 sm:items-end">
            <span className="font-sans text-label-md uppercase tracking-wide text-on-surface-variant">
              Provider
            </span>
            <span className="font-sans text-body-md text-on-surface">
              {invoice.provider.doctorName}
            </span>
            <span className="font-sans text-body-sm text-on-surface-variant">
              {invoice.provider.clinic}
              {invoice.provider.facilityName ? ` • ${invoice.provider.facilityName}` : ""}
            </span>
          </div>
        </div>

        {/* Service */}
        <div className="flex flex-col gap-1 rounded-lg bg-background p-4">
          <span className="font-sans text-label-md text-on-surface-variant">Service</span>
          <span className="font-sans text-body-md text-on-surface">
            {invoice.service.description}
          </span>
          <span className="font-sans text-body-sm text-on-surface-variant">
            Booking reference {invoice.bookingReference}
            {invoice.service.consultationAt
              ? ` • Consultation ${formatDhakaDateTime(invoice.service.consultationAt)}`
              : ""}
            {invoice.service.mode
              ? ` • ${invoice.service.mode === "online" ? "Online" : "In-person"}`
              : ""}
          </span>
        </div>

        {/* Line items */}
        <table className="w-full text-left font-sans text-body-sm">
          <thead className="border-b border-outline text-label-md text-on-surface-variant">
            <tr>
              <th className="py-2">Description</th>
              <th className="py-2 text-right">Qty</th>
              <th className="py-2 text-right">Unit price</th>
              <th className="py-2 text-right">Total</th>
            </tr>
          </thead>
          <tbody>
            {invoice.lineItems.map((item, index) => (
              <tr key={index} className="border-b border-outline/60">
                <td className="py-2 text-on-surface">{item.description}</td>
                <td className="py-2 text-right tabular-nums text-on-surface">{item.quantity}</td>
                <td className="py-2 text-right tabular-nums text-on-surface">
                  {invoice.currency} {item.unitPrice}
                </td>
                <td className="py-2 text-right tabular-nums text-on-surface">
                  {invoice.currency} {item.total}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Totals */}
        <div className="flex flex-col gap-1.5 self-end font-sans text-body-sm">
          <div className="flex items-center justify-between gap-8">
            <span className="text-on-surface-variant">Subtotal</span>
            <span className="tabular-nums text-on-surface">
              {invoice.currency} {invoice.subtotal}
            </span>
          </div>
          <div className="flex items-center justify-between gap-8">
            <span className="text-on-surface-variant">Tax</span>
            <span className="tabular-nums text-on-surface">
              {invoice.currency} {invoice.tax}
            </span>
          </div>
          <div className="flex items-center justify-between gap-8">
            <span className="text-on-surface-variant">Discount</span>
            <span className="tabular-nums text-on-surface">
              {invoice.currency} {invoice.discount}
            </span>
          </div>
          <div className="flex items-center justify-between gap-8 border-t border-outline pt-1.5">
            <span className="font-sans text-label-lg text-on-surface">Total</span>
            <span className="font-display text-title-md tabular-nums text-deep-teal">
              {invoice.currency} {invoice.total}
            </span>
          </div>
        </div>

        {/* Payment */}
        <div className="flex flex-col gap-1 rounded-lg bg-background p-4">
          <span className="font-sans text-label-md text-on-surface-variant">Payment</span>
          {isPaid ? (
            <>
              <span className="font-sans text-body-md text-deep-teal">
                Verified payment received
              </span>
              <span className="font-sans text-body-sm tabular-nums text-on-surface-variant">
                Transaction {invoice.payment.tranId ?? "—"}
                {invoice.payment.verifiedAt
                  ? ` • Verified ${formatDhakaDateTime(invoice.payment.verifiedAt)}`
                  : ""}
              </span>
            </>
          ) : (
            <span className="font-sans text-body-md text-on-surface-variant">
              Payment not yet verified. This document is an invoice, not a paid receipt.
            </span>
          )}
        </div>

        <p className="font-sans text-body-sm text-on-surface-variant">
          This document contains billing information only and no clinical details.
        </p>
      </div>
    </div>
  );
}
