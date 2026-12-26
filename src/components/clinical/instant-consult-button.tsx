"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Zap } from "lucide-react";

import { InstantConsultationDialog } from "@/components/clinical/instant-consultation-dialog";
import { instantConsultationsApi } from "@/lib/api/instant-consultations";
import { useAuth } from "@/lib/auth/session";

/**
 * Doctor card-এ instant consultation action।
 * "Available Now" ব্যাজ কেবল backend-verified accepting অবস্থাতেই দেখাই —
 * অনুমান বা hardcoded দাবি নয়।
 */
export function InstantConsultButton({
  doctorId,
  doctorName,
  className,
}: {
  doctorId: string;
  doctorName: string;
  className?: string;
}) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);

  const availabilityQuery = useQuery({
    queryKey: ["instant-availability", doctorId],
    queryFn: () => instantConsultationsApi.availability(doctorId),
    enabled: Boolean(user),
    refetchInterval: 30_000,
    retry: false,
  });

  const accepting = availabilityQuery.data?.data.accepting === true;

  // Unauthenticated visitor বা non-accepting doctor-এর জন্য কিছুই দেখাই না।
  if (!user || !accepting) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={
          className ??
          "inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-mint-accent bg-soft-mint py-2 font-sans text-label-md text-deep-teal transition-colors hover:bg-mint-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        }
      >
        <Zap className="h-3.5 w-3.5" aria-hidden="true" />
        Available Now — Instant Consultation
      </button>
      <InstantConsultationDialog
        doctorId={doctorId}
        doctorName={doctorName}
        open={open}
        onOpenChange={setOpen}
      />
    </>
  );
}
