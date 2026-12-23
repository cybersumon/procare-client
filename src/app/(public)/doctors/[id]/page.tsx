"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { CalendarClock, MapPin, Star } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { ApiError, getApiErrorMessage } from "@/lib/api/client";
import { appointmentsApi, paymentsApi } from "@/lib/api/appointments";
import { doctorsApi } from "@/lib/api/doctors";
import { facilitiesApi } from "@/lib/api/facilities";
import { useAuth } from "@/lib/auth/session";
import { formatCurrency } from "@/lib/utils";

export default function DoctorProfilePage() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user } = useAuth();
  const doctorId = params.id;

  const preselectedSlotId = searchParams.get("slotId");
  const preselectedFacilityId = searchParams.get("facilityId");

  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(preselectedSlotId);
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [bookingError, setBookingError] = useState<string | null>(null);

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
    queryKey: ["facility-for-booking", preselectedFacilityId],
    queryFn: () => facilitiesApi.get(preselectedFacilityId as string),
    enabled: Boolean(preselectedFacilityId),
  });

  const slots = slotsQuery.data?.data ?? [];
  // Query data reference স্থির থাকায় useMemo শুধু প্রকৃত পরিবর্তনে পুনর্গণনা করে।
  const selectedSlot = useMemo(
    () => slotsQuery.data?.data.find((slot) => slot.slotId === selectedSlotId) ?? null,
    [slotsQuery.data, selectedSlotId],
  );

  // Slot-এর facilityId অগ্রাধিকার পায়; URL-এর facilityId শুধু তখনই যখন slot-এ নেই।
  const effectiveFacilityId = selectedSlot?.facilityId ?? preselectedFacilityId ?? undefined;

  const bookingMutation = useMutation({
    mutationFn: async () => {
      if (!selectedSlot) throw new Error("Select a slot first.");
      const created = await appointmentsApi.create({
        doctorId,
        slotId: selectedSlot.slotId,
        reason: reason.trim(),
        ...(effectiveFacilityId ? { facilityId: effectiveFacilityId } : {}),
      });
      const appointment = created.data;
      // Payment workflow আগের মতোই backend /api/payments/init ব্যবহার করে।
      const payment = await paymentsApi.init(appointment.id);
      return { appointment, payment: payment.data };
    },
    onSuccess: ({ payment }) => {
      toast.success("Appointment held. Redirecting to payment…");
      window.location.assign(payment.gatewayUrl);
    },
    onError: (error) => {
      if (error instanceof ApiError && error.status === 409) {
        setBookingError(
          error.message ||
            "This slot or facility association is no longer valid. Please refresh and choose again.",
        );
        void slotsQuery.refetch();
        return;
      }
      if (error instanceof ApiError && error.status === 401) {
        router.push(`/login?next=${encodeURIComponent(`/doctors/${doctorId}`)}`);
        return;
      }
      setBookingError(getApiErrorMessage(error));
    },
  });

  const handleBook = () => {
    setBookingError(null);
    if (!user) {
      router.push(`/login?next=${encodeURIComponent(`/doctors/${doctorId}`)}`);
      return;
    }
    if (!selectedSlot) {
      setBookingError("Please select an available slot.");
      return;
    }
    if (reason.trim().length < 3) {
      setReasonError("Please describe your concern in at least 3 characters.");
      return;
    }
    setReasonError(null);
    if (bookingMutation.isPending) return;
    bookingMutation.mutate();
  };

  if (doctorQuery.isLoading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10">
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (doctorQuery.isError || !doctorQuery.data) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10">
        <ErrorState
          message={getApiErrorMessage(doctorQuery.error)}
          onRetry={() => void doctorQuery.refetch()}
        />
      </div>
    );
  }

  const doctor = doctorQuery.data.data;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <Card className="mb-6">
        <CardHeader>
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="text-2xl">{doctor.name}</CardTitle>
            {doctor.verifiedBadge ? <Badge>Verified</Badge> : null}
          </div>
          <CardDescription>
            {doctor.specialty} · {doctor.qualifications}
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 text-sm text-slate-700 md:grid-cols-2">
          <p className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-slate-500" aria-hidden="true" />
            {doctor.clinic}, {doctor.city}
          </p>
          <p className="flex items-center gap-2">
            <Star className="h-4 w-4 text-amber-500" aria-hidden="true" />
            {doctor.averageRating !== null
              ? `${doctor.averageRating.toFixed(1)} (${doctor.reviewCount} reviews)`
              : "No ratings yet"}
          </p>
          <p className="font-medium">Consultation fee: {formatCurrency(doctor.consultationFee)}</p>
          {doctor.bio ? <p className="md:col-span-2">{doctor.bio}</p> : null}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="lg:col-span-2">
          <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold text-slate-900">
            <CalendarClock className="h-5 w-5 text-teal-700" aria-hidden="true" />
            Available slots
          </h2>
          {slotsQuery.isLoading ? (
            <Skeleton className="h-24 w-full" />
          ) : slotsQuery.isError ? (
            <ErrorState
              message={getApiErrorMessage(slotsQuery.error)}
              onRetry={() => void slotsQuery.refetch()}
            />
          ) : slots.length === 0 ? (
            <EmptyState title="No available slots" description="Please check back later." />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {slots.map((slot) => {
                const active = slot.slotId === selectedSlotId;
                return (
                  <button
                    key={slot.slotId}
                    type="button"
                    onClick={() => setSelectedSlotId(slot.slotId)}
                    aria-pressed={active}
                    className={`rounded-xl border p-4 text-left text-sm transition-colors ${
                      active
                        ? "border-teal-600 bg-teal-50"
                        : "border-slate-200 bg-white hover:border-teal-400"
                    }`}
                  >
                    <p className="font-medium text-slate-900">
                      {slot.localDate} · {slot.start}–{slot.end}
                    </p>
                    <p className="text-slate-600">
                      {slot.mode === "online" ? "Online" : "In-Person"} · {formatCurrency(slot.fee)}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <aside>
          <Card>
            <CardHeader>
              <CardTitle>Booking summary</CardTitle>
              <CardDescription>Review details before continuing to payment.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3 text-sm">
              <div>
                <p className="text-slate-500">Doctor</p>
                <p className="font-medium text-slate-900">{doctor.name}</p>
              </div>
              <div>
                <p className="text-slate-500">Facility</p>
                <p className="font-medium text-slate-900">
                  {effectiveFacilityId
                    ? facilityQuery.data?.data.name ?? "Selected facility"
                    : doctor.clinic}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Slot</p>
                <p className="font-medium text-slate-900">
                  {selectedSlot
                    ? `${selectedSlot.localDate} · ${selectedSlot.start}–${selectedSlot.end}`
                    : "No slot selected"}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Fee</p>
                <p className="font-medium text-slate-900">
                  {formatCurrency(selectedSlot?.fee ?? doctor.consultationFee)}
                </p>
              </div>
              <FormField id="reason" label="Reason for visit" error={reasonError ?? undefined} required>
                <Input
                  id="reason"
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  placeholder="Briefly describe your concern"
                  aria-invalid={Boolean(reasonError)}
                />
              </FormField>
              {bookingError ? (
                <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
                  {bookingError}
                </p>
              ) : null}
              <Button onClick={handleBook} disabled={bookingMutation.isPending}>
                {bookingMutation.isPending ? "Holding slot…" : "Book & continue to payment"}
              </Button>
              {!user ? (
                <p className="text-xs text-slate-500">
                  You will be asked to{" "}
                  <Link href="/login" className="text-teal-700 hover:underline">
                    sign in
                  </Link>{" "}
                  before booking.
                </p>
              ) : null}
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
