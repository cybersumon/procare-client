"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Info, Search, Star } from "lucide-react";

import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { adminDoctorsApi } from "@/lib/api/doctors";
import { doctorApi } from "@/lib/api/doctor";
import { useAuth } from "@/lib/auth/session";
import { formatDhakaDateTime } from "@/lib/booking";

interface AggregatedReview {
  id: string;
  doctorId: string;
  doctorName: string;
  rating: number;
  feedback: string;
  createdAt: string;
}

export default function AdminReviewsPage() {
  const { user } = useAuth();
  const [search, setSearch] = useState("");
  const [minRating, setMinRating] = useState("all");

  // Admin review endpoint নেই — approved doctor list নিয়ে প্রতিটি doctor-এর
  // public review list থেকে aggregate করি (প্রকৃত ডেটা, কোনো fabrication নয়)।
  const doctorsQuery = useQuery({
    queryKey: ["admin-reviews-doctors"],
    queryFn: () => adminDoctorsApi.list({ status: "approved", limit: 50 }),
    enabled: user?.role === "admin",
    retry: false,
  });

  const doctors = useMemo(
    () => doctorsQuery.data?.data ?? [],
    [doctorsQuery.data],
  );

  const reviewsQuery = useQuery<AggregatedReview[]>({
    queryKey: ["admin-reviews", doctors.map((d) => d.id).join(",")],
    queryFn: async () => {
      const results = await Promise.all(
        doctors.map(async (doctor): Promise<AggregatedReview[]> => {
          try {
            const response = await doctorApi.reviews(doctor.id, { limit: 20 });
            return response.data.map((review) => ({
              id: review.id,
              doctorId: doctor.id,
              doctorName: doctor.name,
              rating: review.rating,
              feedback: review.feedback,
              createdAt: review.createdAt,
            }));
          } catch {
            // কিছু doctor-এর review endpoint fail করলে বাকিগুলো দেখাই।
            return [];
          }
        }),
      );
      return results.flat().sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
    },
    enabled: doctors.length > 0,
    retry: false,
  });

  if (user && user.role !== "admin") {
    return <ErrorState message="This page is available to administrators only." />;
  }

  const allReviews = reviewsQuery.data ?? [];
  const visibleReviews = allReviews
    .filter((review) => (minRating === "all" ? true : review.rating >= Number(minRating)))
    .filter((review) => {
      const needle = search.trim().toLowerCase();
      if (!needle) return true;
      return (
        review.doctorName.toLowerCase().includes(needle) ||
        review.feedback.toLowerCase().includes(needle)
      );
    });

  const averageRating =
    allReviews.length === 0
      ? null
      : Math.round(
          (allReviews.reduce((sum, review) => sum + review.rating, 0) / allReviews.length) * 10,
        ) / 10;

  const isLoading = doctorsQuery.isLoading || (doctors.length > 0 && reviewsQuery.isLoading);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
          Reviews &amp; Moderation
        </h1>
        <p className="font-sans text-body-md text-on-surface-variant">
          {isLoading
            ? "Loading reviews…"
            : reviewsQuery.isError
              ? "Reviews unavailable"
              : `${allReviews.length} review${allReviews.length === 1 ? "" : "s"} across approved doctors`}
        </p>
      </div>

      <div className="flex items-start gap-2 rounded-xl border border-mint-accent bg-soft-mint px-4 py-3">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-deep-teal" aria-hidden="true" />
        <span className="font-sans text-body-sm text-deep-teal">
          Review moderation (hide, restore, delete) is not supported by the current backend. Reviews
          are read-only and aggregated from approved doctors&apos; public review lists.
        </span>
      </div>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="flex flex-col gap-1 rounded-xl border border-outline bg-surface p-5">
          <span className="font-sans text-body-sm text-on-surface-variant">Total Reviews</span>
          <p className="font-display text-headline-md tabular-nums text-on-surface">
            {isLoading ? "—" : allReviews.length}
          </p>
        </div>
        <div className="flex flex-col gap-1 rounded-xl border border-outline bg-surface p-5">
          <span className="font-sans text-body-sm text-on-surface-variant">Average Rating</span>
          <p className="font-display text-headline-md tabular-nums text-deep-teal">
            {isLoading ? "—" : averageRating === null ? "—" : `${averageRating} ★`}
          </p>
        </div>
        <div className="flex flex-col gap-1 rounded-xl border border-outline bg-surface p-5">
          <span className="font-sans text-body-sm text-on-surface-variant">Doctors Reviewed</span>
          <p className="font-display text-headline-md tabular-nums text-on-surface">
            {isLoading ? "—" : new Set(allReviews.map((review) => review.doctorId)).size}
          </p>
        </div>
      </section>

      <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-4 lg:flex-row lg:items-center lg:justify-between">
        <label className="relative w-full lg:w-80">
          <span className="sr-only">Search reviews</span>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-on-surface-variant"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search doctor or review text..."
            className="w-full rounded-full border border-outline bg-background py-1.5 pl-9 pr-4 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </label>
        <label className="flex flex-col gap-1 lg:w-48">
          <span className="sr-only">Filter by minimum rating</span>
          <select
            value={minRating}
            onChange={(event) => setMinRating(event.target.value)}
            className="rounded-full border border-outline bg-background px-4 py-1.5 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
          >
            <option value="all">All ratings</option>
            <option value="5">5 stars</option>
            <option value="4">4+ stars</option>
            <option value="3">3+ stars</option>
            <option value="2">2+ stars</option>
            <option value="1">1+ star</option>
          </select>
        </label>
      </section>

      {isLoading ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-24 w-full rounded-xl" />
        </div>
      ) : doctorsQuery.isError ? (
        <ErrorState
          message={getApiErrorMessage(doctorsQuery.error)}
          onRetry={() => void doctorsQuery.refetch()}
        />
      ) : doctors.length === 0 ? (
        <EmptyState
          title="No approved doctors"
          description="Reviews appear once approved doctors receive patient feedback."
        />
      ) : reviewsQuery.isError ? (
        <ErrorState
          message={getApiErrorMessage(reviewsQuery.error)}
          onRetry={() => void reviewsQuery.refetch()}
        />
      ) : visibleReviews.length === 0 ? (
        <EmptyState
          title="No reviews found"
          description="Try a different search term or rating filter."
        />
      ) : (
        <div className="flex flex-col gap-3">
          {visibleReviews.map((review) => (
            <article
              key={review.id}
              className="flex flex-col gap-2 rounded-xl border border-outline bg-surface p-4 lg:p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Link
                  href={`/dashboard/admin/doctors/${review.doctorId}`}
                  className="font-display text-title-md text-on-surface hover:text-primary"
                >
                  {review.doctorName}
                </Link>
                <span className="inline-flex items-center gap-1 rounded-full border border-mint-accent bg-soft-mint px-2.5 py-0.5 font-sans text-label-md text-deep-teal">
                  <Star className="h-3.5 w-3.5" aria-hidden="true" />
                  {review.rating.toFixed(1)}
                </span>
              </div>
              <p className="font-sans text-body-md text-on-surface">
                &ldquo;{review.feedback}&rdquo;
              </p>
              <span className="font-sans text-body-sm tabular-nums text-on-surface-variant">
                {formatDhakaDateTime(review.createdAt)}
              </span>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
