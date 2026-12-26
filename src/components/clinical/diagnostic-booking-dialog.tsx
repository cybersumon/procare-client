"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { FlaskConical, Loader2 } from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { getApiErrorMessage } from "@/lib/api/client";
import { diagnosticsApi, type DiagnosticService } from "@/lib/api/diagnostics";
import { useAuth } from "@/lib/auth/session";
import { formatCurrency } from "@/lib/utils";

/** আজকের Dhaka তারিখ — date input-এর min হিসেবে ব্যবহার করি। */
function todayDhaka(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

/**
 * Diagnostic booking modal — existing discovery card থেকে খোলা হয়।
 * দাম server-controlled; client শুধু service, date, time ও collection mode পাঠায়।
 */
export function DiagnosticBookingDialog({
  service,
  open,
  onOpenChange,
}: {
  service: DiagnosticService;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [localDate, setLocalDate] = useState(todayDhaka());
  const [start, setStart] = useState("09:00");
  const [collectionMode, setCollectionMode] = useState<"facility_visit" | "home_collection">(
    "facility_visit",
  );
  const [collectionAddress, setCollectionAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const collectionCharge =
    collectionMode === "home_collection" ? (service.homeCollectionCharge ?? 0) : 0;
  const total = service.price + collectionCharge;

  const bookingMutation = useMutation({
    mutationFn: () =>
      diagnosticsApi.createBooking({
        serviceId: service.id,
        localDate,
        start,
        collectionMode,
        ...(collectionMode === "home_collection" ? { collectionAddress: collectionAddress.trim() } : {}),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      }),
    onSuccess: (result) => {
      toast.success(`Diagnostic booking confirmed: ${result.data.reference}`);
      void queryClient.invalidateQueries({ queryKey: ["diagnostic-bookings", "me"] });
      onOpenChange(false);
    },
    onError: (error) => {
      const message = getApiErrorMessage(error);
      setFormError(message);
      toast.error(message);
    },
  });

  const handleSubmit = () => {
    setFormError(null);
    if (!user) {
      setFormError("Please sign in to book a diagnostic test.");
      return;
    }
    if (user.role !== "user") {
      setFormError("Only patient accounts can book diagnostic tests.");
      return;
    }
    if (collectionMode === "home_collection" && collectionAddress.trim().length < 10) {
      setFormError("Please provide a complete collection address (at least 10 characters).");
      return;
    }
    bookingMutation.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FlaskConical className="h-5 w-5 text-primary" aria-hidden="true" />
            Book diagnostic test
          </DialogTitle>
          <DialogDescription>
            {service.name} — {service.facilityName ?? "Selected facility"}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-3">
          {service.preparationInstructions ? (
            <div className="rounded-lg border border-mint-accent bg-soft-mint p-3">
              <span className="font-sans text-label-md text-deep-teal">
                Preparation instructions
              </span>
              <p className="font-sans text-body-sm text-on-surface-variant">
                {service.preparationInstructions}
              </p>
            </div>
          ) : null}

          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1.5">
              <span className="font-sans text-label-md text-on-surface">Date</span>
              <input
                type="date"
                value={localDate}
                min={todayDhaka()}
                onChange={(event) => setLocalDate(event.target.value)}
                className="w-full rounded-md border border-outline bg-background px-3 py-2 font-sans text-body-md text-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-sans text-label-md text-on-surface">Time</span>
              <input
                type="time"
                value={start}
                onChange={(event) => setStart(event.target.value)}
                className="w-full rounded-md border border-outline bg-background px-3 py-2 font-sans text-body-md text-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </label>
          </div>

          <fieldset className="flex flex-col gap-2">
            <legend className="font-sans text-label-md text-on-surface">Collection mode</legend>
            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-outline bg-background px-3 py-2 font-sans text-body-sm text-on-surface">
              <input
                type="radio"
                name="diagnostic-collection-mode"
                checked={collectionMode === "facility_visit"}
                onChange={() => setCollectionMode("facility_visit")}
                className="accent-deep-teal"
              />
              Visit the facility
            </label>
            {service.homeCollectionAvailable ? (
              <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-outline bg-background px-3 py-2 font-sans text-body-sm text-on-surface">
                <input
                  type="radio"
                  name="diagnostic-collection-mode"
                  checked={collectionMode === "home_collection"}
                  onChange={() => setCollectionMode("home_collection")}
                  className="accent-deep-teal"
                />
                Home collection
                {service.homeCollectionCharge !== null
                  ? ` (+${formatCurrency(service.homeCollectionCharge)})`
                  : ""}
              </label>
            ) : null}
          </fieldset>

          {collectionMode === "home_collection" ? (
            <label className="flex flex-col gap-1.5">
              <span className="font-sans text-label-md text-on-surface">Collection address</span>
              <textarea
                rows={2}
                value={collectionAddress}
                onChange={(event) => setCollectionAddress(event.target.value)}
                placeholder="House, road, area, city"
                className="w-full rounded-md border border-outline bg-background px-3 py-2 font-sans text-body-md text-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </label>
          ) : null}

          <label className="flex flex-col gap-1.5">
            <span className="font-sans text-label-md text-on-surface">Notes (optional)</span>
            <input
              type="text"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Any relevant information"
              className="w-full rounded-md border border-outline bg-background px-3 py-2 font-sans text-body-md text-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </label>

          <div className="flex items-center justify-between rounded-lg bg-background px-3 py-2">
            <span className="font-sans text-label-md text-on-surface-variant">Total</span>
            <span className="font-display text-title-md tabular-nums text-deep-teal">
              {formatCurrency(total)}
            </span>
          </div>

          {formError ? (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 font-sans text-body-sm text-red-700">
              {formError}
            </p>
          ) : null}

          <DialogFooter>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={bookingMutation.isPending}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-deep-teal px-6 py-2.5 font-sans text-label-lg text-on-primary transition-colors hover:bg-primary disabled:opacity-60"
            >
              {bookingMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : null}
              {bookingMutation.isPending ? "Booking…" : "Confirm booking"}
            </button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}
