"use client";

import { useMemo } from "react";
import Image from "next/image";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Building2, Info } from "lucide-react";

import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { doctorApi } from "@/lib/api/doctor";
import { facilitiesApi } from "@/lib/api/facilities";
import type { Facility } from "@/lib/api/types";
import { formatSlotTime } from "@/lib/booking";
import { addDays, dhakaToday, formatDoctorWeekday } from "@/lib/doctor";
import { getFacilityTypeLabel, isOptimizableImage } from "@/lib/media";
import { formatCurrency } from "@/lib/utils";

interface FacilityCardData {
  facility: Facility;
  slotCount: number;
  openCount: number;
  fee: number | null;
  modes: string[];
  scheduleSummary: string;
}

/** Slot schedule থেকে weekday ও সময়ের সারসংক্ষেপ — শুধু প্রকৃত slot ডেটা। */
function summarizeSchedule(
  slots: Array<{ localDate: string; start: string; end: string }>,
): string {
  if (slots.length === 0) return "No published slots";
  const weekdays = Array.from(new Set(slots.map((slot) => formatDoctorWeekday(slot.localDate))));
  const sorted = slots.slice().sort((a, b) => a.start.localeCompare(b.start));
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  return `${weekdays.join(", ")} • ${formatSlotTime(first.start)} – ${formatSlotTime(last.end)}`;
}

export default function DoctorFacilitiesPage() {
  const today = dhakaToday();
  const rangeEnd = addDays(today, 30);

  const slotsQuery = useQuery({
    queryKey: ["doctor-slots", "facilities", today, rangeEnd],
    queryFn: () => doctorApi.slots({ from: today, to: rangeEnd }),
    retry: false,
  });

  const schedules = useMemo(() => slotsQuery.data?.data ?? [], [slotsQuery.data]);

  // Slot-এ থাকা facilityId গুলোই doctor-এর প্রকৃত affiliated facility।
  const facilityIds = useMemo(() => {
    const ids = new Set<string>();
    for (const schedule of schedules) {
      for (const slot of schedule.slots) {
        if (slot.facilityId) ids.add(slot.facilityId);
      }
    }
    return Array.from(ids);
  }, [schedules]);

  const facilitiesQuery = useQuery({
    queryKey: ["doctor-facilities", facilityIds],
    queryFn: async () => {
      const results = await Promise.all(
        facilityIds.map(async (id) => {
          try {
            const response = await facilitiesApi.get(id);
            return response.data;
          } catch {
            return null;
          }
        }),
      );
      return results.filter((item): item is NonNullable<typeof item> => item !== null);
    },
    enabled: facilityIds.length > 0,
    retry: false,
  });

  const cards = useMemo<FacilityCardData[]>(() => {
    const facilities = facilitiesQuery.data ?? [];
    return facilities.map((facility) => {
      const facilitySlots = schedules
        .flatMap((schedule) =>
          schedule.slots.map((slot) => ({ ...slot, localDate: schedule.localDate })),
        )
        .filter((slot) => slot.facilityId === facility.id);
      const fees = facilitySlots.map((slot) => slot.fee).filter((fee) => typeof fee === "number");
      const modes = Array.from(
        new Set(facilitySlots.map((slot) => (slot.mode === "online" ? "Online" : "In-person"))),
      );
      return {
        facility,
        slotCount: facilitySlots.length,
        openCount: facilitySlots.filter((slot) => slot.state === "available").length,
        fee: fees.length > 0 ? Math.min(...fees) : null,
        modes,
        scheduleSummary: summarizeSchedule(facilitySlots),
      };
    });
  }, [facilitiesQuery.data, schedules]);

  const isLoading = slotsQuery.isLoading || (facilityIds.length > 0 && facilitiesQuery.isLoading);
  const isError = slotsQuery.isError || facilitiesQuery.isError;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
          Facilities &amp; Chambers
        </h1>
        <p className="font-sans text-body-md text-on-surface-variant">
          Your assigned facilities and chamber availability.
        </p>
      </div>

      <div className="flex items-start gap-2 rounded-xl border border-mint-accent bg-soft-mint px-4 py-3">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-deep-teal" aria-hidden="true" />
        <span className="font-sans text-body-sm text-deep-teal">
          Facility affiliations are assigned by Facility Operators or Platform Administrators. You can
          manage your chamber availability slots for each assigned location.
        </span>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Skeleton className="h-72 w-full rounded-2xl" />
          <Skeleton className="h-72 w-full rounded-2xl" />
        </div>
      ) : isError ? (
        <ErrorState
          message={getApiErrorMessage(slotsQuery.error ?? facilitiesQuery.error)}
          onRetry={() => {
            void slotsQuery.refetch();
            void facilitiesQuery.refetch();
          }}
        />
      ) : cards.length === 0 ? (
        <EmptyState
          title="No facility affiliations found"
          description="Facilities appear here once an operator or administrator assigns you and you publish slots for that facility."
          action={
            <Link
              href="/dashboard/doctor/availability"
              className="mt-2 rounded-full bg-deep-teal px-4 py-2 font-sans text-label-md text-on-primary"
            >
              Manage Availability
            </Link>
          }
        />
      ) : (
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {cards.map(({ facility, slotCount, openCount, fee, modes, scheduleSummary }) => (
            <article
              key={facility.id}
              className="flex flex-col overflow-hidden rounded-2xl border border-outline bg-surface"
            >
              {isOptimizableImage(facility.imageUrl) ? (
                <span className="relative h-36 w-full lg:h-48">
                  <Image
                    src={facility.imageUrl as string}
                    alt={facility.name}
                    fill
                    sizes="(max-width: 1024px) 100vw, 50vw"
                    className="object-cover"
                  />
                </span>
              ) : (
                <span className="flex h-36 w-full items-center justify-center bg-surface-container text-deep-teal lg:h-48">
                  <Building2 className="h-10 w-10" aria-hidden="true" />
                </span>
              )}

              <div className="flex flex-1 flex-col gap-4 p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 flex-col">
                    <span className="font-sans text-label-md text-deep-teal">
                      {getFacilityTypeLabel(facility.type)}
                    </span>
                    <h2 className="font-display text-title-md text-on-surface">{facility.name}</h2>
                    <p className="font-sans text-body-sm text-on-surface-variant">
                      {facility.address}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full border border-mint-accent bg-soft-mint px-2.5 py-0.5 font-sans text-label-md text-deep-teal">
                    {facility.status === "active" ? "Active" : "Suspended"}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 rounded-xl border border-outline bg-background p-4">
                  <div>
                    <span className="font-sans text-body-sm text-on-surface-variant">City</span>
                    <p className="font-sans text-label-lg text-on-surface">{facility.city}</p>
                  </div>
                  <div>
                    <span className="font-sans text-body-sm text-on-surface-variant">
                      Consultation Fee
                    </span>
                    <p className="font-sans text-label-lg tabular-nums text-on-surface">
                      {fee !== null ? formatCurrency(fee) : "—"}
                    </p>
                  </div>
                  <div>
                    <span className="font-sans text-body-sm text-on-surface-variant">Slots</span>
                    <p className="font-sans text-label-lg tabular-nums text-on-surface">
                      {slotCount} total • {openCount} open
                    </p>
                  </div>
                  <div>
                    <span className="font-sans text-body-sm text-on-surface-variant">Mode</span>
                    <p className="font-sans text-label-lg text-on-surface">
                      {modes.length > 0 ? modes.join(", ") : "—"}
                    </p>
                  </div>
                  <div className="col-span-2">
                    <span className="font-sans text-body-sm text-on-surface-variant">
                      Chamber Schedule
                    </span>
                    <p className="font-sans text-body-sm tabular-nums text-on-surface">
                      {scheduleSummary}
                    </p>
                  </div>
                </div>

                <div className="mt-auto flex items-center gap-2 pt-1">
                  <Link
                    href="/dashboard/doctor/availability"
                    className="flex-1 rounded-full bg-deep-teal py-2 text-center font-sans text-label-md text-on-primary transition-colors hover:bg-primary"
                  >
                    Manage Availability
                  </Link>
                  <Link
                    href={`/facilities/${facility.id}`}
                    className="rounded-full border border-outline px-4 py-2 font-sans text-label-md text-on-surface transition-colors hover:bg-surface-container"
                  >
                    View Facility
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </section>
      )}

      <p className="font-sans text-body-sm text-on-surface-variant">
        Facility affiliations are derived from your published slots. The backend does not expose a
        doctor-facing affiliation list or self-assignment endpoint.
      </p>
    </div>
  );
}
