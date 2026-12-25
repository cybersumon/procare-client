"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "react-toastify";
import {
  ArrowLeft,
  CreditCard,
  ExternalLink,
  Info,
  Landmark,
  Loader2,
  Lock,
  Pencil,
  ShieldCheck,
  Smartphone,
  Stethoscope,
} from "lucide-react";

import { BookingProgress } from "@/components/booking/booking-progress";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { ApiError, getApiErrorMessage } from "@/lib/api/client";
import { appointmentsApi, paymentsApi } from "@/lib/api/appointments";
import { doctorsApi } from "@/lib/api/doctors";
import { facilitiesApi } from "@/lib/api/facilities";
import { usersApi } from "@/lib/api/users";
import { useAuth } from "@/lib/auth/session";
import { formatLocalDate, formatSlotTime } from "@/lib/booking";
import { isOptimizableImage } from "@/lib/media";
import { formatCurrency } from "@/lib/utils";

export default function BookingCheckoutPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user, isLoading: authLoading } = useAuth();

  const doctorId = searchParams.get("doctorId") ?? "";
  const slotId = searchParams.get("slotId") ?? "";
  const reason = (searchParams.get("reason") ?? "").trim();
  const facilityId = searchParams.get("facilityId") ?? undefined;
  // Follow-up booking reference — server-side ownership ও doctor যাচাই করে।
  const followUpOf = searchParams.get("followUpOf") ?? undefined;

  const [submitError, setSubmitError] = useState<string | null>(null);

  const doctorQuery = useQuery({
    queryKey: ["doctor-profile", doctorId],
    queryFn: () => doctorsApi.get(doctorId),
    enabled: Boolean(doctorId),
  });

  const slotsQuery = useQuery({
    queryKey: ["doctor-slots", doctorId],
    queryFn: () => doctorsApi.slots(doctorId),
    enabled: Boolean(doctorId),
  });

  const facilityQuery = useQuery({
    queryKey: ["facility-for-booking", facilityId],
    queryFn: () => facilitiesApi.get(facilityId as string),
    enabled: Boolean(facilityId),
  });

  const profileQuery = useQuery({
    queryKey: ["user-profile"],
    queryFn: () => usersApi.profile(),
    enabled: Boolean(user),
  });

  const selectedSlot = useMemo(
    () => slotsQuery.data?.data.find((slot) => slot.slotId === slotId) ?? null,
    [slotsQuery.data, slotId],
  );

  const bookingMutation = useMutation({
    mutationFn: async () => {
      if (!selectedSlot) throw new Error("Selected slot is no longer available.");
      const created = await appointmentsApi.create({
        doctorId,
        slotId: selectedSlot.slotId,
        reason,
        ...(selectedSlot.facilityId ? { facilityId: selectedSlot.facilityId } : {}),
        ...(followUpOf ? { followUpOf } : {}),
      });
      const appointment = created.data;
      const payment = await paymentsApi.init(appointment.id);
      return { appointment, payment: payment.data };
    },
    onSuccess: ({ payment }) => {
      toast.success("Appointment held. Redirecting to SSLCommerz…");
      window.location.assign(payment.gatewayUrl);
    },
    onError: (error) => {
      if (error instanceof ApiError && error.status === 401) {
        const next = `${window.location.pathname}${window.location.search}`;
        router.push(`/login?next=${encodeURIComponent(next)}`);
        return;
      }
      if (error instanceof ApiError && error.status === 409) {
        setSubmitError(
          error.message ||
            "This slot or appointment state changed. Please choose another slot.",
        );
        void slotsQuery.refetch();
        return;
      }
      setSubmitError(getApiErrorMessage(error));
    },
  });

  const handleProceed = () => {
    setSubmitError(null);
    if (!user) {
      const next = `${window.location.pathname}${window.location.search}`;
      router.push(`/login?next=${encodeURIComponent(next)}`);
      return;
    }
    if (bookingMutation.isPending) return;
    bookingMutation.mutate();
  };

  const editHref = doctorId
    ? `/doctors/${doctorId}/book?${new URLSearchParams({
        ...(slotId ? { slotId } : {}),
        ...(facilityId ? { facilityId } : {}),
        ...(followUpOf ? { followUpOf } : {}),
      }).toString()}`
    : "/doctors";

  if (!doctorId || !slotId || reason.length < 3) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 md:px-6">
        <EmptyState
          title="Booking details are incomplete"
          description="Please choose a doctor, date and time slot before continuing to checkout."
          action={
            <Link
              href="/doctors"
              className="mt-2 rounded-full bg-deep-teal px-6 py-2.5 font-sans text-label-lg text-on-primary"
            >
              Find Doctors
            </Link>
          }
        />
      </div>
    );
  }

  if (doctorQuery.isLoading || slotsQuery.isLoading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 md:px-6">
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  if (doctorQuery.isError || !doctorQuery.data) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 md:px-6">
        <ErrorState
          message={getApiErrorMessage(doctorQuery.error)}
          onRetry={() => void doctorQuery.refetch()}
        />
      </div>
    );
  }

  const doctor = doctorQuery.data.data;
  const patientName = profileQuery.data?.data.name ?? user?.name ?? "—";
  const patientPhone = profileQuery.data?.data.phone ?? "";
  const facilityName = facilityId
    ? facilityQuery.data?.data.name ?? "Selected facility"
    : doctor.clinic;
  const facilityAddress = facilityId
    ? [facilityQuery.data?.data.address, facilityQuery.data?.data.city]
        .filter(Boolean)
        .join(", ")
    : doctor.city;

  return (
    <div className="mx-auto max-w-7xl px-4 pb-28 pt-6 md:px-6 md:py-10 lg:pb-10">
      {/* Mobile header */}
      <div className="mb-4 flex items-center justify-between rounded-full border border-outline bg-surface px-4 py-2 shadow-soft lg:hidden">
        <Link
          href={editHref}
          className="inline-flex items-center gap-1.5 font-sans text-label-md text-on-surface"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Edit
        </Link>
        <span className="font-display text-title-md text-on-surface">Step 4 of 4</span>
        <span className="font-sans text-label-md tabular-nums text-deep-teal">
          {formatCurrency(selectedSlot?.fee ?? doctor.consultationFee)}
        </span>
      </div>

      {/* Desktop header */}
      <div className="mb-6 hidden items-center justify-between gap-4 lg:flex">
        <div className="flex flex-col gap-1">
          <span className="font-sans text-label-md uppercase tracking-wider text-primary">
            Step 4 of 4 • Final Review
          </span>
          <h1 className="font-display text-headline-lg text-on-surface">
            Review &amp; proceed to payment
          </h1>
          <p className="font-sans text-body-md text-on-surface-variant">
            Verify your appointment details before redirecting to the hosted SSLCommerz payment
            gateway.
          </p>
        </div>
        <div className="flex items-center gap-4">
          <BookingProgress currentStep={4} />
          <Link
            href={editHref}
            className="inline-flex items-center gap-1.5 rounded-full border border-outline bg-surface px-4 py-2 font-sans text-label-lg text-on-surface transition-colors hover:bg-surface-container"
          >
            <Pencil className="h-4 w-4" aria-hidden="true" />
            Edit Booking
          </Link>
        </div>
      </div>

      {!authLoading && !user ? (
        <div className="mb-6 flex flex-col items-start justify-between gap-3 rounded-lg border border-mint-accent bg-soft-mint p-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <Lock className="mt-0.5 h-5 w-5 shrink-0 text-deep-teal" aria-hidden="true" />
            <div className="flex flex-col gap-1">
              <span className="font-sans text-label-lg text-deep-teal">
                Sign in required to continue
              </span>
              <span className="font-sans text-body-sm text-on-surface-variant">
                Your booking details will be preserved while you sign in.
              </span>
            </div>
          </div>
          <Link
            href={`/login?next=${encodeURIComponent(
              `${typeof window !== "undefined" ? window.location.pathname + window.location.search : "/doctors"}`,
            )}`}
            className="shrink-0 rounded-full bg-deep-teal px-6 py-2.5 font-sans text-label-lg text-on-primary transition-colors hover:bg-primary"
          >
            Sign In &amp; Continue
          </Link>
        </div>
      ) : null}

      {!selectedSlot ? (
        <div className="mb-6 flex flex-col items-start justify-between gap-3 rounded-lg border border-error/30 bg-error/10 p-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <Info className="mt-0.5 h-5 w-5 shrink-0 text-error" aria-hidden="true" />
            <div className="flex flex-col gap-1">
              <span className="font-sans text-label-lg text-error">
                Selected slot is no longer available
              </span>
              <span className="font-sans text-body-sm text-on-surface">
                The slot was just reserved or expired. Please choose another available time.
              </span>
            </div>
          </div>
          <Link
            href={editHref}
            className="shrink-0 rounded-full border border-outline bg-surface px-4 py-2 font-sans text-label-md text-on-surface"
          >
            Choose Another Slot
          </Link>
        </div>
      ) : null}

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-8">
        {/* Left column */}
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-7">
          {/* Appointment details */}
          <section className="flex flex-col gap-4 rounded-xl border border-outline bg-surface p-5 shadow-soft sm:p-6">
            <div className="flex items-center justify-between gap-2 border-b border-outline pb-4">
              <h2 className="font-display text-title-lg text-on-surface">Appointment Details</h2>
              <Link
                href={editHref}
                className="inline-flex items-center gap-1.5 font-sans text-label-md text-deep-teal hover:text-primary"
              >
                <Pencil className="h-4 w-4" aria-hidden="true" />
                Edit Details
              </Link>
            </div>

            <div className="flex items-center gap-4">
              {isOptimizableImage(doctor.avatarUrl) ? (
                <span className="relative h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-surface-container">
                  <Image
                    src={doctor.avatarUrl}
                    alt={doctor.name}
                    fill
                    sizes="80px"
                    className="object-cover object-top"
                  />
                </span>
              ) : (
                <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-lg bg-surface-container text-primary">
                  <Stethoscope className="h-8 w-8" aria-hidden="true" />
                </span>
              )}
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className="font-display text-title-lg text-on-surface">{doctor.name}</span>
                <span className="font-sans text-body-md text-on-surface-variant">
                  {doctor.specialty}
                  {doctor.qualifications ? ` • ${doctor.qualifications}` : ""}
                </span>
                <span className="font-sans text-label-md text-deep-teal">
                  {facilityName}
                  {facilityAddress ? ` — ${facilityAddress}` : ""}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 border-t border-outline pt-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1 rounded-lg bg-background p-4">
                <span className="font-sans text-label-md text-on-surface-variant">
                  Date &amp; Time
                </span>
                <span className="font-display text-title-md tabular-nums text-on-surface">
                  {selectedSlot
                    ? `${formatLocalDate(selectedSlot.localDate, { weekday: true, year: true })} • ${formatSlotTime(selectedSlot.start)}`
                    : "Slot unavailable"}
                </span>
              </div>
              <div className="flex flex-col gap-1 rounded-lg bg-background p-4">
                <span className="font-sans text-label-md text-on-surface-variant">
                  Patient Name
                </span>
                <span className="font-display text-title-md text-on-surface">
                  {patientName}
                  {patientPhone ? ` (${patientPhone})` : ""}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-1 rounded-lg bg-background p-4">
              <span className="font-sans text-label-md text-on-surface-variant">
                Reason for visit
              </span>
              <span className="font-sans text-body-md text-on-surface">{reason}</span>
            </div>
          </section>

          {/* Hosted gateway notice */}
          <section className="flex flex-col gap-4 rounded-xl border border-outline bg-surface p-5 shadow-soft sm:p-6">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-soft-mint text-deep-teal">
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="flex flex-col">
                <h2 className="font-display text-title-lg text-on-surface">
                  Hosted SSLCommerz Checkout
                </h2>
                <span className="font-sans text-body-sm text-on-surface-variant">
                  ProCare never collects card numbers, CVV, or mobile banking PINs directly.
                </span>
              </div>
            </div>

            <p className="font-sans text-body-md text-on-surface-variant">
              Clicking{" "}
              <strong className="font-semibold text-on-surface">Proceed to SSLCommerz</strong> opens
              the official PCI-DSS certified SSLCommerz payment page where you can pay using:
            </p>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <div className="flex items-center gap-2 rounded-md border border-outline bg-background p-3">
                <Smartphone className="h-4 w-4 shrink-0 text-deep-teal" aria-hidden="true" />
                <span className="font-sans text-label-md text-on-surface">
                  bKash / Nagad / Rocket
                </span>
              </div>
              <div className="flex items-center gap-2 rounded-md border border-outline bg-background p-3">
                <CreditCard className="h-4 w-4 shrink-0 text-deep-teal" aria-hidden="true" />
                <span className="font-sans text-label-md text-on-surface">
                  Visa / Mastercard / Amex
                </span>
              </div>
              <div className="flex items-center gap-2 rounded-md border border-outline bg-background p-3">
                <Landmark className="h-4 w-4 shrink-0 text-deep-teal" aria-hidden="true" />
                <span className="font-sans text-label-md text-on-surface">Net Banking</span>
              </div>
            </div>
          </section>
        </div>

        {/* Right column: payment summary */}
        <aside className="flex flex-col gap-4 rounded-xl border border-outline bg-surface p-5 shadow-soft lg:sticky lg:top-24 lg:col-span-5 sm:p-6">
          <span className="font-sans text-label-md uppercase tracking-wider text-primary">
            Payment Summary (BDT)
          </span>

          <div className="flex flex-col gap-3 border-b border-outline pb-4">
            <div className="flex items-center justify-between gap-3">
              <span className="font-sans text-body-md text-on-surface-variant">
                Doctor Consultation Fee
              </span>
              <span className="font-display text-title-md tabular-nums text-on-surface">
                {formatCurrency(selectedSlot?.fee ?? doctor.consultationFee)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="font-sans text-body-md text-on-surface-variant">
                Platform Booking Fee
              </span>
              <span className="font-display text-title-md tabular-nums text-success">
                {formatCurrency(0)}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="font-display text-title-lg text-on-surface">Total Payable</span>
            <span className="font-display text-headline-lg tabular-nums text-deep-teal">
              {formatCurrency(selectedSlot?.fee ?? doctor.consultationFee)}
            </span>
          </div>

          {submitError ? (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 font-sans text-body-sm text-red-700">
              {submitError}
            </p>
          ) : null}

          <button
            type="button"
            onClick={handleProceed}
            disabled={bookingMutation.isPending || !selectedSlot}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-deep-teal px-6 py-4 font-sans text-label-lg text-on-primary shadow-soft transition-colors hover:bg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-70"
          >
            {bookingMutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Preparing secure checkout…</span>
              </>
            ) : (
              <>
                <Lock className="h-4 w-4" aria-hidden="true" />
                <span>Proceed to SSLCommerz</span>
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </>
            )}
          </button>

          <div className="flex items-start gap-2 rounded-md border border-outline bg-soft-mint p-4">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-deep-teal" aria-hidden="true" />
            <span className="font-sans text-body-sm text-on-surface-variant">
              After payment, ProCare verifies your transaction server-side before confirming your
              appointment slot.
            </span>
          </div>
        </aside>
      </div>

      {/* Mobile sticky CTA */}
      <div className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-between gap-3 border-t border-outline bg-surface/95 px-4 py-3 backdrop-blur-md lg:hidden">
        <div className="flex flex-col">
          <span className="font-sans text-body-sm text-on-surface-variant">Total</span>
          <span className="font-display text-title-lg tabular-nums text-deep-teal">
            {formatCurrency(selectedSlot?.fee ?? doctor.consultationFee)}
          </span>
        </div>
        <button
          type="button"
          onClick={handleProceed}
          disabled={bookingMutation.isPending || !selectedSlot}
          className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-deep-teal px-4 py-3 font-sans text-label-lg text-on-primary disabled:cursor-not-allowed disabled:opacity-70"
        >
          {bookingMutation.isPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Preparing…</span>
            </>
          ) : (
            <>
              <Lock className="h-4 w-4" aria-hidden="true" />
              <span>Proceed to SSLCommerz</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
