"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { HeartOff, Search } from "lucide-react";

import { PatientAvatar } from "@/components/patient/patient-ui";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Pagination } from "@/components/ui/pagination";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { wishlistApi } from "@/lib/api/patient";
import type { PublicDoctor } from "@/lib/api/types";
import { formatCurrency } from "@/lib/utils";

type SavedDoctor = PublicDoctor & { favoritedAt: string };

export default function PatientSavedDoctorsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [removeTarget, setRemoveTarget] = useState<SavedDoctor | null>(null);

  const wishlistQuery = useQuery({
    queryKey: ["patient-wishlist", page],
    queryFn: () => wishlistApi.list({ page, limit: 9 }),
  });

  const removeMutation = useMutation({
    mutationFn: (doctorId: string) => wishlistApi.remove(doctorId),
    onSuccess: () => {
      toast.success("Doctor removed from saved list.");
      setRemoveTarget(null);
      void queryClient.invalidateQueries({ queryKey: ["patient-wishlist"] });
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  });

  const visible = useMemo(() => {
    const doctors = wishlistQuery.data?.data ?? [];
    if (!search.trim()) return doctors;
    const needle = search.trim().toLowerCase();
    return doctors.filter((doctor) =>
      `${doctor.name} ${doctor.specialty} ${doctor.clinic} ${doctor.city}`
        .toLowerCase()
        .includes(needle),
    );
  }, [wishlistQuery.data, search]);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <span className="font-sans text-label-md uppercase tracking-wider text-primary">
            Doctor Wishlist
          </span>
          <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
            Your Saved Specialists
          </h1>
        </div>
        <span className="font-sans text-label-lg tabular-nums text-on-surface-variant">
          {wishlistQuery.data?.total ?? 0} Doctors Saved
        </span>
      </div>

      <div className="relative w-full lg:w-72">
        <Search
          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-on-surface-variant"
          aria-hidden="true"
        />
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search saved doctors..."
          aria-label="Search saved doctors"
          className="w-full rounded-full border border-outline bg-surface py-2 pl-10 pr-4 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
        />
      </div>

      {wishlistQuery.isLoading ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Skeleton className="h-44 rounded-xl" />
          <Skeleton className="h-44 rounded-xl" />
        </div>
      ) : wishlistQuery.isError ? (
        <ErrorState
          message={getApiErrorMessage(wishlistQuery.error)}
          onRetry={() => void wishlistQuery.refetch()}
        />
      ) : visible.length === 0 ? (
        <EmptyState
          title="No saved doctors"
          description="Save specialists from the doctor directory to find them quickly here."
          action={
            <Link
              href="/doctors"
              className="mt-2 rounded-full bg-deep-teal px-5 py-2.5 font-sans text-label-lg text-on-primary"
            >
              Find Doctors
            </Link>
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {visible.map((doctor) => (
              <article
                key={doctor.id}
                className="flex flex-col gap-4 rounded-xl border border-outline bg-surface p-5"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex min-w-0 items-center gap-4">
                    <PatientAvatar name={doctor.name} avatarUrl={doctor.avatarUrl} size="md" />
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <span className="font-sans text-label-md text-primary">
                        {doctor.specialty}
                      </span>
                      <h2 className="truncate font-display text-title-lg text-on-surface">
                        {doctor.name}
                      </h2>
                      <span className="truncate font-sans text-body-sm text-on-surface-variant">
                        {doctor.clinic}
                        {typeof doctor.experienceYears === "number"
                          ? ` • ${doctor.experienceYears} yrs exp`
                          : ""}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setRemoveTarget(doctor)}
                    aria-label={`Remove ${doctor.name} from saved`}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-outline text-error transition-colors hover:bg-surface-container"
                  >
                    <HeartOff className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                <div className="flex items-center justify-between rounded-lg bg-background px-4 py-2">
                  <span className="font-sans text-body-sm text-on-surface-variant">
                    {doctor.city}
                  </span>
                  <span className="font-display text-title-md tabular-nums text-deep-teal">
                    {formatCurrency(doctor.consultationFee)}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <Link
                    href={`/doctors/${doctor.id}`}
                    className="rounded-full border border-outline py-2.5 text-center font-sans text-label-lg text-on-surface transition-colors hover:bg-surface-container"
                  >
                    View Profile
                  </Link>
                  <Link
                    href={`/doctors/${doctor.id}/book`}
                    className="rounded-full bg-deep-teal py-2.5 text-center font-sans text-label-lg text-on-primary transition-colors hover:bg-primary"
                  >
                    Book Appointment
                  </Link>
                </div>
              </article>
            ))}
          </div>

          <Pagination
            page={page}
            limit={wishlistQuery.data?.limit ?? 9}
            total={wishlistQuery.data?.total ?? 0}
            onPageChange={setPage}
          />
        </>
      )}

      <ConfirmDialog
        open={Boolean(removeTarget)}
        onOpenChange={(open) => !open && setRemoveTarget(null)}
        title="Remove saved doctor?"
        description={
          removeTarget
            ? `${removeTarget.name} will be removed from your saved doctors list.`
            : ""
        }
        confirmLabel="Remove"
        cancelLabel="Keep"
        destructive
        isPending={removeMutation.isPending}
        onConfirm={() => {
          if (removeTarget) removeMutation.mutate(removeTarget.id);
        }}
      />
    </div>
  );
}
