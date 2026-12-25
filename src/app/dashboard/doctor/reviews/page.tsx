"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search, Star } from "lucide-react";

import { Pagination } from "@/components/ui/pagination";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { doctorApi } from "@/lib/api/doctor";
import { formatDhakaDateTime } from "@/lib/booking";

const PAGE_SIZE = 10;
const RATING_FILTERS = [0, 5, 4, 3, 2, 1];

export default function DoctorReviewsPage() {
  const [search, setSearch] = useState("");
  const [ratingFilter, setRatingFilter] = useState(0);
  const [page, setPage] = useState(1);

  const applicationQuery = useQuery({
    queryKey: ["doctor-application"],
    queryFn: () => doctorApi.application(),
    retry: false,
  });
  const analyticsQuery = useQuery({
    queryKey: ["doctor-analytics"],
    queryFn: () => doctorApi.analytics(),
    retry: false,
  });

  const doctorId = applicationQuery.data?.data.id;
  const isEligible =
    applicationQuery.data?.data.verificationStatus === "approved" &&
    applicationQuery.data?.data.verifiedBadge === true;

  const reviewsQuery = useQuery({
    queryKey: ["doctor-reviews", doctorId],
    queryFn: () => doctorApi.reviews(doctorId as string, { page: 1, limit: 50 }),
    enabled: Boolean(doctorId) && isEligible,
    retry: false,
  });

  const analytics = analyticsQuery.data?.data;
  const reviews = useMemo(() => reviewsQuery.data?.data ?? [], [reviewsQuery.data]);
  const totalReviews = reviewsQuery.data?.total ?? 0;

  // Rating distribution — শুধু লোড হওয়া review থেকে (backend aggregate distribution নেই)।
  const distribution = useMemo(() => {
    const counts: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    for (const review of reviews) {
      const bucket = Math.min(5, Math.max(1, Math.round(review.rating)));
      counts[bucket] = (counts[bucket] ?? 0) + 1;
    }
    return counts;
  }, [reviews]);

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return reviews.filter((review) => {
      if (ratingFilter > 0 && Math.round(review.rating) !== ratingFilter) return false;
      if (needle && !review.feedback.toLowerCase().includes(needle)) return false;
      return true;
    });
  }, [reviews, search, ratingFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const isLoading = applicationQuery.isLoading || (isEligible && reviewsQuery.isLoading);

  if (isLoading) {
    return (
      <div className="flex flex-col gap-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Skeleton className="h-56 rounded-2xl lg:col-span-4" />
          <Skeleton className="h-56 rounded-2xl lg:col-span-8" />
        </div>
      </div>
    );
  }

  if (applicationQuery.isError) {
    return (
      <ErrorState
        message={getApiErrorMessage(applicationQuery.error)}
        onRetry={() => void applicationQuery.refetch()}
      />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
          Reviews &amp; Ratings
        </h1>
        <p className="font-sans text-body-md text-on-surface-variant">
          Patient-submitted ratings and feedback for your verified profile.
        </p>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Rating summary */}
        <section className="flex min-w-0 flex-col gap-4 rounded-2xl border border-outline bg-surface p-5 lg:col-span-4 lg:p-6">
          <div className="flex flex-col gap-1">
            <span className="font-sans text-body-sm text-on-surface-variant">Overall Rating</span>
            <p className="font-display text-headline-md tabular-nums text-deep-teal">
              {analytics?.averageRating !== null && analytics?.averageRating !== undefined
                ? `${analytics.averageRating.toFixed(1)} ★`
                : "No rating yet"}
            </p>
            <span className="font-sans text-body-sm tabular-nums text-on-surface-variant">
              Based on {analytics?.reviewCount ?? totalReviews} verified review
              {(analytics?.reviewCount ?? totalReviews) === 1 ? "" : "s"}
            </span>
          </div>

          {reviews.length > 0 ? (
            <div className="flex flex-col gap-2">
              {[5, 4, 3, 2, 1].map((star) => {
                const count = distribution[star] ?? 0;
                const percent = reviews.length > 0 ? Math.round((count / reviews.length) * 100) : 0;
                return (
                  <div key={star} className="flex items-center gap-2 font-sans text-body-sm">
                    <span className="w-8 shrink-0 tabular-nums text-on-surface-variant">
                      {star} ★
                    </span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-background">
                      <div
                        className="h-full rounded-full bg-deep-teal"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                    <span className="w-10 shrink-0 text-right tabular-nums text-on-surface-variant">
                      {count}
                    </span>
                  </div>
                );
              })}
              <p className="font-sans text-body-sm text-on-surface-variant">
                Distribution based on {reviews.length} loaded review
                {reviews.length === 1 ? "" : "s"}
                {totalReviews > reviews.length ? ` of ${totalReviews} total` : ""}.
              </p>
            </div>
          ) : null}
        </section>

        {/* Reviews list */}
        <section className="flex min-w-0 flex-col gap-4 lg:col-span-8">
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-outline bg-surface p-4">
            <label className="relative min-w-0 flex-1">
              <span className="sr-only">Search reviews</span>
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-on-surface-variant"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                placeholder="Search feedback..."
                className="w-full rounded-full border border-outline bg-background py-2 pl-9 pr-4 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </label>
            <label className="flex items-center gap-2">
              <span className="sr-only">Filter by rating</span>
              <select
                value={ratingFilter}
                onChange={(event) => {
                  setRatingFilter(Number(event.target.value));
                  setPage(1);
                }}
                className="rounded-full border border-outline bg-surface px-4 py-2 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
              >
                {RATING_FILTERS.map((value) => (
                  <option key={value} value={value}>
                    {value === 0 ? "All ratings" : `${value} ★`}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {!isEligible ? (
            <EmptyState
              title="Reviews unavailable"
              description="Individual reviews are available only for approved doctors with a verified badge."
            />
          ) : reviewsQuery.isError ? (
            <ErrorState
              message={getApiErrorMessage(reviewsQuery.error)}
              onRetry={() => void reviewsQuery.refetch()}
            />
          ) : pageItems.length === 0 ? (
            <EmptyState
              title={reviews.length === 0 ? "No reviews yet" : "No matching reviews"}
              description={
                reviews.length === 0
                  ? "Patient reviews will appear here after completed consultations."
                  : "Try a different search term or rating filter."
              }
            />
          ) : (
            <>
              <div className="flex flex-col gap-3">
                {pageItems.map((review) => (
                  <article
                    key={review.id}
                    className="flex flex-col gap-1.5 rounded-xl border border-outline bg-surface p-5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-display text-title-md text-on-surface">
                        Verified Patient
                      </span>
                      <span className="inline-flex items-center gap-1 font-sans text-label-md tabular-nums text-deep-teal">
                        <Star className="h-3.5 w-3.5" aria-hidden="true" />
                        {review.rating.toFixed(1)} ★ • {formatDhakaDateTime(review.createdAt)}
                      </span>
                    </div>
                    <p className="font-sans text-body-sm text-on-surface">{review.feedback}</p>
                  </article>
                ))}
              </div>

              <Pagination
                page={safePage}
                limit={PAGE_SIZE}
                total={filtered.length}
                onPageChange={setPage}
              />
            </>
          )}

          <div className="flex flex-col gap-2 rounded-xl border border-outline bg-background p-4">
            <p className="font-sans text-body-sm text-on-surface-variant">
              Patient identities are not exposed by the review API. Review replies and reporting are
              not supported by the current backend.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
