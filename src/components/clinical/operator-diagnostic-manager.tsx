"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { FlaskConical, Loader2, Plus } from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import {
  diagnosticsApi,
  type DiagnosticBooking,
  type DiagnosticBookingStatus,
  type DiagnosticCategory,
  type DiagnosticService,
} from "@/lib/api/diagnostics";
import { formatCurrency } from "@/lib/utils";

const CATEGORY_OPTIONS: Array<{ key: DiagnosticCategory; label: string }> = [
  { key: "hematology", label: "Hematology" },
  { key: "biochemistry", label: "Biochemistry" },
  { key: "immunology", label: "Immunology" },
  { key: "microbiology", label: "Microbiology" },
  { key: "radiology", label: "Radiology" },
  { key: "cardiology_diagnostics", label: "Cardiology Diagnostics" },
  { key: "hormone_testing", label: "Hormone Testing" },
  { key: "health_screening_package", label: "Health Screening Package" },
];

const NEXT_STATUS: Record<DiagnosticBookingStatus, DiagnosticBookingStatus[]> = {
  requested: ["confirmed", "cancelled"],
  confirmed: ["collection_scheduled", "cancelled"],
  collection_scheduled: ["sample_collected", "collection_failed", "cancelled"],
  sample_collected: ["processing"],
  processing: ["report_ready"],
  report_ready: [],
  cancelled: [],
  collection_failed: ["collection_scheduled", "cancelled"],
};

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

/**
 * Operator diagnostic management — existing facility detail page-এ tab হিসেবে render হয়।
 * সব endpoint facility-scoped; অন্য facility-র service/booking কখনো দেখা বা বদলানো যায় না।
 */
export function OperatorDiagnosticManager({ facilityId }: { facilityId: string }) {
  const queryClient = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: "",
    category: "hematology" as DiagnosticCategory,
    description: "",
    price: "",
    preparationInstructions: "",
    turnaroundHours: "",
    homeCollectionAvailable: false,
    homeCollectionCharge: "",
    isActive: true,
  });

  const servicesQuery = useQuery({
    queryKey: ["operator-diagnostic-services", facilityId],
    queryFn: () => diagnosticsApi.facilityServices(facilityId),
    enabled: Boolean(facilityId),
  });

  const bookingsQuery = useQuery({
    queryKey: ["operator-diagnostic-bookings", facilityId],
    queryFn: () => diagnosticsApi.facilityBookings(facilityId),
    enabled: Boolean(facilityId),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      diagnosticsApi.createService(facilityId, {
        name: form.name.trim(),
        category: form.category,
        ...(form.description.trim() ? { description: form.description.trim() } : {}),
        price: Number(form.price),
        ...(form.preparationInstructions.trim()
          ? { preparationInstructions: form.preparationInstructions.trim() }
          : {}),
        ...(form.turnaroundHours ? { turnaroundHours: Number(form.turnaroundHours) } : {}),
        homeCollectionAvailable: form.homeCollectionAvailable,
        ...(form.homeCollectionAvailable && form.homeCollectionCharge
          ? { homeCollectionCharge: Number(form.homeCollectionCharge) }
          : {}),
        isActive: form.isActive,
      }),
    onSuccess: () => {
      toast.success("Diagnostic service added.");
      setCreateOpen(false);
      setFormError(null);
      setForm({
        name: "",
        category: "hematology",
        description: "",
        price: "",
        preparationInstructions: "",
        turnaroundHours: "",
        homeCollectionAvailable: false,
        homeCollectionCharge: "",
        isActive: true,
      });
      void queryClient.invalidateQueries({ queryKey: ["operator-diagnostic-services", facilityId] });
    },
    onError: (error) => {
      const message = getApiErrorMessage(error);
      setFormError(message);
      toast.error(message);
    },
  });

  const toggleMutation = useMutation({
    mutationFn: ({ serviceId, isActive }: { serviceId: string; isActive: boolean }) =>
      diagnosticsApi.updateService(facilityId, serviceId, { isActive }),
    onSuccess: () => {
      toast.success("Service availability updated.");
      void queryClient.invalidateQueries({ queryKey: ["operator-diagnostic-services", facilityId] });
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  });

  const statusMutation = useMutation({
    mutationFn: ({ bookingId, status }: { bookingId: string; status: DiagnosticBookingStatus }) =>
      diagnosticsApi.updateBookingStatus(facilityId, bookingId, { status }),
    onSuccess: () => {
      toast.success("Booking status updated.");
      void queryClient.invalidateQueries({ queryKey: ["operator-diagnostic-bookings", facilityId] });
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  });

  const services = servicesQuery.data?.data ?? [];
  const bookings = bookingsQuery.data?.data ?? [];

  const handleCreate = () => {
    setFormError(null);
    if (form.name.trim().length < 2) {
      setFormError("Service name is required.");
      return;
    }
    const price = Number(form.price);
    if (!Number.isFinite(price) || price <= 0) {
      setFormError("Enter a valid price greater than zero.");
      return;
    }
    if (form.homeCollectionAvailable) {
      const charge = Number(form.homeCollectionCharge);
      if (!Number.isFinite(charge) || charge < 0) {
        setFormError("Home collection charge is required when home collection is enabled.");
        return;
      }
    }
    createMutation.mutate();
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Services */}
      <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-display text-title-lg text-on-surface">
            <FlaskConical className="h-4 w-4 text-primary" aria-hidden="true" />
            Diagnostic Services
          </h2>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full bg-deep-teal px-4 py-2 font-sans text-label-md text-on-primary transition-colors hover:bg-primary"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add service
          </button>
        </div>

        {servicesQuery.isLoading ? (
          <Skeleton className="h-24 w-full" />
        ) : servicesQuery.isError ? (
          <ErrorState
            message={getApiErrorMessage(servicesQuery.error)}
            onRetry={() => void servicesQuery.refetch()}
          />
        ) : services.length === 0 ? (
          <EmptyState
            title="No diagnostic services yet"
            description="Add your first diagnostic test so patients can discover and book it."
          />
        ) : (
          <div className="divide-y divide-outline">
            {services.map((service: DiagnosticService) => (
              <div key={service.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="flex min-w-0 flex-col">
                  <span className="font-display text-title-md text-on-surface">{service.name}</span>
                  <span className="font-sans text-body-sm text-on-surface-variant">
                    {service.categoryLabel} • {formatCurrency(service.price)}
                    {service.homeCollectionAvailable
                      ? ` • Home collection${service.homeCollectionCharge !== null ? ` +${formatCurrency(service.homeCollectionCharge)}` : ""}`
                      : ""}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    toggleMutation.mutate({ serviceId: service.id, isActive: !service.isActive })
                  }
                  disabled={toggleMutation.isPending}
                  className={`rounded-full border px-4 py-1.5 font-sans text-label-md transition-colors disabled:opacity-60 ${
                    service.isActive
                      ? "border-mint-accent bg-soft-mint text-deep-teal"
                      : "border-outline bg-background text-on-surface-variant"
                  }`}
                >
                  {service.isActive ? "Active" : "Inactive"}
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Bookings */}
      <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-5">
        <h2 className="font-display text-title-lg text-on-surface">Diagnostic Bookings</h2>
        {bookingsQuery.isLoading ? (
          <Skeleton className="h-24 w-full" />
        ) : bookingsQuery.isError ? (
          <ErrorState
            message={getApiErrorMessage(bookingsQuery.error)}
            onRetry={() => void bookingsQuery.refetch()}
          />
        ) : bookings.length === 0 ? (
          <EmptyState
            title="No diagnostic bookings yet"
            description="Patient bookings for your services will appear here."
          />
        ) : (
          <div className="divide-y divide-outline">
            {bookings.map((booking: DiagnosticBooking) => {
              const nextStatuses = NEXT_STATUS[booking.status] ?? [];
              return (
                <div key={booking.id} className="flex flex-col gap-2 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 flex-col">
                      <span className="font-display text-title-md text-on-surface">
                        {booking.serviceName}
                      </span>
                      <span className="font-sans text-body-sm tabular-nums text-on-surface-variant">
                        {booking.reference} • {booking.localDate} {booking.start} •{" "}
                        {booking.collectionMode === "home_collection"
                          ? "Home collection"
                          : "Facility visit"}
                      </span>
                    </div>
                    <span className="rounded-full border border-outline bg-background px-3 py-1 font-sans text-label-md text-on-surface">
                      {STATUS_LABEL[booking.status]}
                    </span>
                  </div>
                  {booking.collectionAddress ? (
                    <span className="font-sans text-body-sm text-on-surface-variant">
                      Address: {booking.collectionAddress}
                    </span>
                  ) : null}
                  {nextStatuses.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {nextStatuses.map((status) => (
                        <button
                          key={status}
                          type="button"
                          onClick={() => statusMutation.mutate({ bookingId: booking.id, status })}
                          disabled={statusMutation.isPending}
                          className="rounded-full border border-outline px-3 py-1.5 font-sans text-label-md text-on-surface transition-colors hover:bg-surface-container disabled:opacity-60"
                        >
                          Mark {STATUS_LABEL[status].toLowerCase()}
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Create service dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add diagnostic service</DialogTitle>
            <DialogDescription>
              Patients will see this test with the price and preparation instructions you provide.
            </DialogDescription>
          </DialogHeader>
          <div className="flex max-h-[60vh] flex-col gap-3 overflow-y-auto pr-1">
            <label className="flex flex-col gap-1.5">
              <span className="font-sans text-label-md text-on-surface">Test name</span>
              <input
                type="text"
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
                placeholder="Complete Blood Count (CBC)"
                className="w-full rounded-md border border-outline bg-background px-3 py-2 font-sans text-body-md text-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-sans text-label-md text-on-surface">Category</span>
              <select
                value={form.category}
                onChange={(event) =>
                  setForm({ ...form, category: event.target.value as DiagnosticCategory })
                }
                className="w-full rounded-md border border-outline bg-background px-3 py-2 font-sans text-body-md text-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
              >
                {CATEGORY_OPTIONS.map((option) => (
                  <option key={option.key} value={option.key}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-sans text-label-md text-on-surface">Price (BDT)</span>
              <input
                type="number"
                min={1}
                value={form.price}
                onChange={(event) => setForm({ ...form, price: event.target.value })}
                className="w-full rounded-md border border-outline bg-background px-3 py-2 font-sans text-body-md tabular-nums text-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-sans text-label-md text-on-surface">Description</span>
              <textarea
                rows={2}
                value={form.description}
                onChange={(event) => setForm({ ...form, description: event.target.value })}
                className="w-full rounded-md border border-outline bg-background px-3 py-2 font-sans text-body-md text-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-sans text-label-md text-on-surface">
                Preparation instructions (facility-provided)
              </span>
              <textarea
                rows={2}
                value={form.preparationInstructions}
                onChange={(event) => setForm({ ...form, preparationInstructions: event.target.value })}
                placeholder="e.g. 8 hours fasting required"
                className="w-full rounded-md border border-outline bg-background px-3 py-2 font-sans text-body-md text-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-sans text-label-md text-on-surface">
                Estimated report turnaround (hours)
              </span>
              <input
                type="number"
                min={1}
                value={form.turnaroundHours}
                onChange={(event) => setForm({ ...form, turnaroundHours: event.target.value })}
                className="w-full rounded-md border border-outline bg-background px-3 py-2 font-sans text-body-md tabular-nums text-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </label>
            <label className="flex cursor-pointer items-center gap-2 font-sans text-body-sm text-on-surface">
              <input
                type="checkbox"
                checked={form.homeCollectionAvailable}
                onChange={(event) =>
                  setForm({ ...form, homeCollectionAvailable: event.target.checked })
                }
                className="accent-deep-teal"
              />
              Home collection available
            </label>
            {form.homeCollectionAvailable ? (
              <label className="flex flex-col gap-1.5">
                <span className="font-sans text-label-md text-on-surface">
                  Home collection charge (BDT)
                </span>
                <input
                  type="number"
                  min={0}
                  value={form.homeCollectionCharge}
                  onChange={(event) => setForm({ ...form, homeCollectionCharge: event.target.value })}
                  className="w-full rounded-md border border-outline bg-background px-3 py-2 font-sans text-body-md tabular-nums text-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </label>
            ) : null}
            <label className="flex cursor-pointer items-center gap-2 font-sans text-body-sm text-on-surface">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(event) => setForm({ ...form, isActive: event.target.checked })}
                className="accent-deep-teal"
              />
              Active (visible to patients)
            </label>
            {formError ? (
              <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 font-sans text-body-sm text-red-700">
                {formError}
              </p>
            ) : null}
          </div>
          <DialogFooter>
            <button
              type="button"
              onClick={handleCreate}
              disabled={createMutation.isPending}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-deep-teal px-6 py-2.5 font-sans text-label-lg text-on-primary transition-colors hover:bg-primary disabled:opacity-60"
            >
              {createMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : null}
              {createMutation.isPending ? "Saving…" : "Add service"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
