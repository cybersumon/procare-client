"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Building2, MapPin } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { operatorFacilitiesApi } from "@/lib/api/facilities";
import { useAuth } from "@/lib/auth/session";

export default function OperatorFacilitiesPage() {
  const { user } = useAuth();
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["operator-facilities"],
    queryFn: () => operatorFacilitiesApi.list(),
    enabled: user?.role === "operator",
  });

  if (user && user.role !== "operator") {
    return <ErrorState message="This page is available to facility operators only." />;
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Assigned facilities</h1>
        <p className="mt-1 text-sm text-slate-600">
          Facilities where you have an active operator membership.
        </p>
      </div>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-36 w-full" />
          <Skeleton className="h-36 w-full" />
        </div>
      ) : isError ? (
        <ErrorState message={getApiErrorMessage(error)} onRetry={() => void refetch()} />
      ) : !data || data.data.length === 0 ? (
        <EmptyState
          title="No assigned facilities"
          description="You do not have an active operator assignment yet."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {data.data.map((facility) => (
            <Card key={facility.id}>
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
              <CardContent>
                <Button asChild size="sm">
                  <Link href={`/dashboard/operator/facilities/${facility.id}`}>
                    Open dashboard
                  </Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
