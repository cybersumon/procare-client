"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { MapPin, Search, Star } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Pagination } from "@/components/ui/pagination";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { doctorsApi, type PublicDoctorQuery } from "@/lib/api/doctors";
import { formatCurrency } from "@/lib/utils";

export default function DoctorsPage() {
  const searchParams = useSearchParams();
  // Homepage search থেকে আসা supported query params (search, specialty, city) প্রাথমিক মান হিসেবে ব্যবহার করি।
  const initialSearch = searchParams.get("search") ?? "";
  const [name, setName] = useState(initialSearch);
  const [specialty, setSpecialty] = useState(searchParams.get("specialty") ?? "");
  const [city, setCity] = useState(searchParams.get("city") ?? "");
  const [sort, setSort] = useState<PublicDoctorQuery["sort"]>("newest");
  const [page, setPage] = useState(1);

  const query: PublicDoctorQuery = {
    page,
    limit: 9,
    name: name.trim() || undefined,
    specialty: specialty.trim() || undefined,
    city: city.trim() || undefined,
    sort,
  };

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["public-doctors", query],
    queryFn: () => doctorsApi.list(query),
  });

  const resetPage = <T,>(setter: (value: T) => void) => (value: T) => {
    setter(value);
    setPage(1);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-slate-900">Find Specialists</h1>
        <p className="mt-1 text-sm text-slate-600">
          Browse approved, verified and active specialists.
        </p>
      </div>

      <Card className="mb-6">
        <CardContent className="grid gap-4 p-4 md:grid-cols-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="doctor-name">Name</Label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                id="doctor-name"
                className="pl-9"
                placeholder="Doctor name"
                value={name}
                onChange={(event) => resetPage(setName)(event.target.value)}
              />
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="doctor-specialty">Specialty</Label>
            <Input
              id="doctor-specialty"
              placeholder="e.g. Cardiology"
              value={specialty}
              onChange={(event) => resetPage(setSpecialty)(event.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="doctor-city">City</Label>
            <Input
              id="doctor-city"
              placeholder="e.g. Dhaka"
              value={city}
              onChange={(event) => resetPage(setCity)(event.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="doctor-sort">Sort</Label>
            <Select value={sort} onValueChange={(value) => resetPage(setSort)(value as PublicDoctorQuery["sort"])}>
              <SelectTrigger id="doctor-sort">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="newest">Newest</SelectItem>
                <SelectItem value="fee_asc">Fee: Low to High</SelectItem>
                <SelectItem value="fee_desc">Fee: High to Low</SelectItem>
                <SelectItem value="rating_desc">Top Rated</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-44 w-full" />
          ))}
        </div>
      ) : isError ? (
        <ErrorState message={getApiErrorMessage(error)} onRetry={() => void refetch()} />
      ) : !data || data.data.length === 0 ? (
        <EmptyState title="No specialists found" description="Try adjusting your search filters." />
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-3">
            {data.data.map((doctor) => (
              <Card key={doctor.id} className="flex flex-col">
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle>{doctor.name}</CardTitle>
                    {doctor.verifiedBadge ? <Badge>Verified</Badge> : null}
                  </div>
                  <CardDescription>{doctor.specialty}</CardDescription>
                </CardHeader>
                <CardContent className="mt-auto flex flex-col gap-3 text-sm text-slate-700">
                  <p className="flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                    {doctor.city}
                  </p>
                  <div className="flex items-center justify-between">
                    <span className="font-medium">{formatCurrency(doctor.consultationFee)}</span>
                    <span className="flex items-center gap-1">
                      <Star className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
                      {doctor.averageRating !== null
                        ? `${doctor.averageRating.toFixed(1)} (${doctor.reviewCount})`
                        : "No ratings"}
                    </span>
                  </div>
                  <Button asChild size="sm">
                    <Link href={`/doctors/${doctor.id}`}>View & book</Link>
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
          <Pagination page={data.page} limit={data.limit} total={data.total} onPageChange={setPage} />
        </>
      )}
    </div>
  );
}
