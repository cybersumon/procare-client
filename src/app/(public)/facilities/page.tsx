"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Building2, MapPin, Search } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Pagination } from "@/components/ui/pagination";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { facilitiesApi, type PublicFacilityQuery } from "@/lib/api/facilities";

const ALL = "all";

export default function FacilitiesPage() {
  const searchParams = useSearchParams();
  // Homepage search থেকে আসা supported query params (search, city, type) প্রাথমিক মান হিসেবে ব্যবহার করি।
  const initialType = searchParams.get("type");
  const [search, setSearch] = useState(searchParams.get("search") ?? "");
  const [type, setType] = useState<string>(
    initialType === "clinic" || initialType === "diagnostic_center" ? initialType : ALL,
  );
  const [city, setCity] = useState(searchParams.get("city") ?? "");
  const [department, setDepartment] = useState("");
  const [sort, setSort] = useState<"name_asc" | "newest">("name_asc");
  const [page, setPage] = useState(1);

  const query: PublicFacilityQuery = {
    page,
    limit: 9,
    search: search.trim() || undefined,
    type: type === ALL ? undefined : (type as "clinic" | "diagnostic_center"),
    city: city.trim() || undefined,
    department: department.trim() || undefined,
    sort,
  };

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["public-facilities", query],
    queryFn: () => facilitiesApi.list(query),
  });

  // Generic filter handler — যেকোনো typed state setter-এর সাথে কাজ করে ও page 1-এ ফেরায়।
  const updateFilter = <T,>(setter: (value: T) => void) => (value: T) => {
    setter(value);
    setPage(1);
  };

  // Sort শুধু allowlisted মান গ্রহণ করে — অজানা মান উপেক্ষা করা হয়।
  const handleSortChange = (value: string) => {
    if (value === "name_asc" || value === "newest") {
      setSort(value);
      setPage(1);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-slate-900">Clinics & Diagnostic Centers</h1>
        <p className="mt-1 text-sm text-slate-600">
          Find active ProCare facilities and view their affiliated specialists.
        </p>
      </div>

      <Card className="mb-6">
        <CardContent className="grid gap-4 p-4 md:grid-cols-5">
          <div className="flex flex-col gap-1.5 md:col-span-2">
            <Label htmlFor="facility-search">Search by name</Label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                id="facility-search"
                className="pl-9"
                placeholder="Facility name"
                value={search}
                onChange={(event) => updateFilter(setSearch)(event.target.value)}
              />
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="facility-type">Type</Label>
            <Select value={type} onValueChange={updateFilter(setType)}>
              <SelectTrigger id="facility-type">
                <SelectValue placeholder="All types" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All types</SelectItem>
                <SelectItem value="clinic">Clinic</SelectItem>
                <SelectItem value="diagnostic_center">Diagnostic Center</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="facility-city">City</Label>
            <Input
              id="facility-city"
              placeholder="e.g. Dhaka"
              value={city}
              onChange={(event) => updateFilter(setCity)(event.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="facility-department">Department</Label>
            <Input
              id="facility-department"
              placeholder="e.g. Cardiology"
              value={department}
              onChange={(event) => updateFilter(setDepartment)(event.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1.5 md:col-span-2">
            <Label htmlFor="facility-sort">Sort</Label>
            <Select value={sort} onValueChange={handleSortChange}>
              <SelectTrigger id="facility-sort">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="name_asc">Name (A–Z)</SelectItem>
                <SelectItem value="newest">Newest</SelectItem>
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
        <EmptyState
          title="No facilities found"
          description="Try adjusting your search or filters."
        />
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-3">
            {data.data.map((facility) => (
              <Card key={facility.id} className="flex flex-col">
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <Building2 className="h-5 w-5 text-teal-700" aria-hidden="true" />
                    <Badge variant="secondary">
                      {facility.type === "clinic" ? "Clinic" : "Diagnostic Center"}
                    </Badge>
                  </div>
                  <CardTitle>{facility.name}</CardTitle>
                  <CardDescription className="flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                    {facility.city}
                  </CardDescription>
                </CardHeader>
                <CardContent className="mt-auto flex flex-col gap-3">
                  <p className="line-clamp-2 text-sm text-slate-600">
                    {facility.description ?? facility.address}
                  </p>
                  <Button asChild size="sm">
                    <Link href={`/facilities/${facility.id}`}>View facility</Link>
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
