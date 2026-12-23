"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Building2, CalendarClock, Mail, MapPin, Phone, Star } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { facilitiesApi } from "@/lib/api/facilities";
import { formatCurrency } from "@/lib/utils";

export default function FacilityProfilePage() {
  const params = useParams<{ id: string }>();
  const facilityId = params.id;
  const [selectedDoctorId, setSelectedDoctorId] = useState<string | null>(null);

  const profileQuery = useQuery({
    queryKey: ["facility-profile", facilityId],
    queryFn: () => facilitiesApi.get(facilityId),
    enabled: Boolean(facilityId),
  });

  const slotsQuery = useQuery({
    queryKey: ["facility-slots", facilityId],
    queryFn: () => facilitiesApi.slots(facilityId),
    enabled: Boolean(facilityId),
  });

  if (profileQuery.isLoading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10">
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (profileQuery.isError || !profileQuery.data) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10">
        <ErrorState
          message={getApiErrorMessage(profileQuery.error)}
          onRetry={() => void profileQuery.refetch()}
        />
      </div>
    );
  }

  const facility = profileQuery.data.data;
  const slots = (slotsQuery.data?.data ?? []).filter(
    (slot) => !selectedDoctorId || slot.doctorId === selectedDoctorId,
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <Card className="mb-6">
        <CardHeader>
          <div className="flex flex-wrap items-center gap-2">
            <Building2 className="h-6 w-6 text-teal-700" aria-hidden="true" />
            <CardTitle className="text-2xl">{facility.name}</CardTitle>
            <Badge variant="secondary">
              {facility.type === "clinic" ? "Clinic" : "Diagnostic Center"}
            </Badge>
          </div>
          <CardDescription>{facility.description ?? "No description provided."}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 text-sm text-slate-700 md:grid-cols-2">
          <p className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-slate-500" aria-hidden="true" />
            {facility.address}, {facility.city}
          </p>
          {facility.phone ? (
            <p className="flex items-center gap-2">
              <Phone className="h-4 w-4 text-slate-500" aria-hidden="true" />
              {facility.phone}
            </p>
          ) : null}
          {facility.email ? (
            <p className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-slate-500" aria-hidden="true" />
              {facility.email}
            </p>
          ) : null}
        </CardContent>
      </Card>

      <section className="mb-8">
        <h2 className="mb-3 text-lg font-semibold text-slate-900">Departments</h2>
        {facility.departments.length === 0 ? (
          <EmptyState title="No departments listed" />
        ) : (
          <div className="flex flex-wrap gap-2">
            {facility.departments.map((department) => (
              <Badge key={department.id} variant="outline">
                {department.specialty}
              </Badge>
            ))}
          </div>
        )}
      </section>

      <section className="mb-8">
        <h2 className="mb-3 text-lg font-semibold text-slate-900">Affiliated doctors</h2>
        {facility.doctors.length === 0 ? (
          <EmptyState
            title="No affiliated doctors"
            description="This facility has no eligible affiliated doctors yet."
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {facility.doctors.map((doctor) => (
              <Card key={doctor.id}>
                <CardHeader>
                  <CardTitle>{doctor.name}</CardTitle>
                  <CardDescription>
                    {doctor.specialty} · {doctor.city}
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-3 text-sm text-slate-700">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-medium">{formatCurrency(doctor.consultationFee)}</span>
                    <span className="flex items-center gap-1">
                      <Star className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
                      {doctor.averageRating !== null
                        ? `${doctor.averageRating.toFixed(1)} (${doctor.reviewCount})`
                        : "No ratings yet"}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button asChild size="sm" variant="outline">
                      <Link href={`/doctors/${doctor.id}`}>View profile</Link>
                    </Button>
                    <Button
                      size="sm"
                      variant={selectedDoctorId === doctor.id ? "default" : "secondary"}
                      onClick={() =>
                        setSelectedDoctorId((current) => (current === doctor.id ? null : doctor.id))
                      }
                    >
                      {selectedDoctorId === doctor.id ? "Showing slots" : "Show slots"}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold text-slate-900">
          <CalendarClock className="h-5 w-5 text-teal-700" aria-hidden="true" />
          Available appointment slots
        </h2>
        {slotsQuery.isLoading ? (
          <Skeleton className="h-24 w-full" />
        ) : slotsQuery.isError ? (
          <ErrorState
            message={getApiErrorMessage(slotsQuery.error)}
            onRetry={() => void slotsQuery.refetch()}
          />
        ) : slots.length === 0 ? (
          <EmptyState
            title="No available slots"
            description="There are no upcoming available slots for this selection."
          />
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {slots.map((slot) => (
              <Card key={`${slot.doctorId}-${slot.slotId}`}>
                <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
                  <div>
                    <p className="font-medium text-slate-900">{slot.doctorName}</p>
                    <p className="text-slate-600">
                      {slot.localDate} · {slot.start}–{slot.end} ·{" "}
                      {slot.mode === "online" ? "Online" : "In-Person"}
                    </p>
                    <p className="text-slate-700">{formatCurrency(slot.fee)}</p>
                  </div>
                  <Button asChild size="sm">
                    <Link
                      href={`/doctors/${slot.doctorId}?slotId=${encodeURIComponent(slot.slotId)}&facilityId=${facility.id}`}
                    >
                      Book appointment
                    </Link>
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
