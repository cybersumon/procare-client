"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { BellOff, CheckCheck } from "lucide-react";

import { Pagination } from "@/components/ui/pagination";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { notificationsApi, type PatientNotification } from "@/lib/api/patient";
import { useAuth } from "@/lib/auth/session";
import { formatDhakaDateTime } from "@/lib/booking";

type NotificationFilter = "all" | "unread";

const FILTERS: Array<{ key: NotificationFilter; label: string }> = [
  { key: "all", label: "All" },
  { key: "unread", label: "Unread" },
];

function categoryLabel(notification: PatientNotification): string {
  if (notification.resourceType === "payment") return "Payment";
  if (notification.resourceType === "consultation") return "Consultation";
  if (notification.resourceType === "review") return "Review";
  if (notification.resourceType === "appointment") return "Appointment";
  return "System";
}

/**
 * Notification resource → operator dashboard destination।
 * Operator-এর facility scope server-side যাচাই হয়, তাই list route-এ পাঠাই —
 * নির্দিষ্ট appointment-এর facility না জেনে detail link বানানো নিরাপদ নয়।
 */
function destinationFor(notification: PatientNotification): { href: string; label: string } | null {
  if (notification.resourceType === "appointment") {
    return { href: "/dashboard/operator/appointments", label: "View Appointments" };
  }
  if (notification.resourceType === "payment") {
    return { href: "/dashboard/operator/payments", label: "View Payments" };
  }
  if (notification.resourceType === "consultation") {
    return { href: "/dashboard/operator/appointments", label: "View Appointments" };
  }
  if (notification.resourceType === "review") {
    return { href: "/dashboard/operator/analytics", label: "View Analytics" };
  }
  return null;
}

export default function OperatorNotificationsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<NotificationFilter>("all");
  const [page, setPage] = useState(1);

  const notificationsQuery = useQuery({
    queryKey: ["operator-notifications", filter, page],
    queryFn: () =>
      notificationsApi.list({
        page,
        limit: 10,
        readStatus: filter === "unread" ? "unread" : "all",
      }),
    enabled: user?.role === "operator",
  });

  const unreadQuery = useQuery({
    queryKey: ["notifications-unread-count"],
    queryFn: () => notificationsApi.unreadCount(),
    enabled: user?.role === "operator",
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["operator-notifications"] });
    void queryClient.invalidateQueries({ queryKey: ["notifications-unread-count"] });
  };

  const markReadMutation = useMutation({
    mutationFn: (id: string) => notificationsApi.markRead(id),
    onSuccess: () => invalidate(),
    onError: (error) => toast.error(getApiErrorMessage(error)),
  });

  const markAllMutation = useMutation({
    mutationFn: () => notificationsApi.markAllRead(),
    onSuccess: () => {
      toast.success("All notifications marked as read.");
      invalidate();
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  });

  if (user && user.role !== "operator") {
    return <ErrorState message="This page is available to facility operators only." />;
  }

  const notifications = notificationsQuery.data?.data ?? [];
  const total = notificationsQuery.data?.total ?? 0;
  const limit = notificationsQuery.data?.limit ?? 10;
  const unreadCount = unreadQuery.data?.count ?? 0;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
            Notifications
          </h1>
          <p className="font-sans text-body-md text-on-surface-variant">
            {unreadCount} unread update{unreadCount === 1 ? "" : "s"} for your operator account.
          </p>
        </div>
        <button
          type="button"
          onClick={() => markAllMutation.mutate()}
          disabled={markAllMutation.isPending || unreadCount === 0}
          className="inline-flex items-center gap-1.5 rounded-full border border-outline bg-surface px-4 py-2 font-sans text-label-md text-on-surface transition-colors hover:bg-surface-container disabled:opacity-60"
        >
          <CheckCheck className="h-4 w-4" aria-hidden="true" />
          {markAllMutation.isPending ? "Marking…" : "Mark All as Read"}
        </button>
      </div>

      <div className="flex items-center justify-between gap-3">
        <div
          className="flex items-center gap-1 rounded-full border border-outline bg-surface p-1"
          role="tablist"
          aria-label="Filter notifications"
        >
          {FILTERS.map((item) => {
            const active = filter === item.key;
            return (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setFilter(item.key);
                  setPage(1);
                }}
                className={`rounded-full px-4 py-1.5 font-sans text-label-md transition-colors ${
                  active
                    ? "bg-deep-teal text-on-primary"
                    : "text-on-surface-variant hover:bg-surface-container"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
        <span className="font-sans text-body-sm tabular-nums text-on-surface-variant">
          {unreadCount} unread
        </span>
      </div>

      {notificationsQuery.isLoading ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-24 w-full rounded-xl" />
        </div>
      ) : notificationsQuery.isError ? (
        <ErrorState
          message={getApiErrorMessage(notificationsQuery.error)}
          onRetry={() => void notificationsQuery.refetch()}
        />
      ) : notifications.length === 0 ? (
        <EmptyState
          title={filter === "unread" ? "No unread notifications" : "No notifications yet"}
          description="Updates about your facility appointments and change requests will appear here."
        />
      ) : (
        <>
          <div className="flex flex-col gap-3">
            {notifications.map((notification) => {
              const destination = destinationFor(notification);
              const unread = !notification.isRead;
              return (
                <article
                  key={notification.id}
                  className={`flex flex-col gap-2 rounded-xl border p-4 sm:flex-row sm:items-start sm:justify-between ${
                    unread ? "border-mint-accent bg-soft-mint" : "border-outline bg-surface"
                  }`}
                >
                  <div className="flex min-w-0 flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-2 py-0.5 font-sans text-label-md ${
                          unread
                            ? "bg-deep-teal text-on-primary"
                            : "border border-outline bg-background text-on-surface-variant"
                        }`}
                      >
                        {categoryLabel(notification)}
                      </span>
                      <span className="font-sans text-body-sm tabular-nums text-on-surface-variant">
                        {formatDhakaDateTime(notification.createdAt)}
                      </span>
                    </div>
                    <h2 className="font-display text-title-md text-on-surface">
                      {notification.title}
                    </h2>
                    <p className="font-sans text-body-sm text-on-surface-variant">
                      {notification.message}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {unread ? (
                      <button
                        type="button"
                        onClick={() => markReadMutation.mutate(notification.id)}
                        disabled={markReadMutation.isPending}
                        className="rounded-full border border-outline bg-surface px-3 py-1.5 font-sans text-label-md text-on-surface transition-colors hover:bg-surface-container disabled:opacity-60"
                      >
                        Mark read
                      </button>
                    ) : null}
                    {destination ? (
                      <Link
                        href={destination.href}
                        onClick={() => {
                          if (unread) markReadMutation.mutate(notification.id);
                        }}
                        className="whitespace-nowrap rounded-full bg-deep-teal px-4 py-1.5 font-sans text-label-md text-on-primary transition-colors hover:bg-primary"
                      >
                        {destination.label}
                      </Link>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>

          <Pagination page={page} limit={limit} total={total} onPageChange={setPage} />
        </>
      )}

      <div className="flex items-center gap-2 rounded-xl border border-outline bg-background p-4">
        <BellOff className="h-4 w-4 shrink-0 text-on-surface-variant" aria-hidden="true" />
        <span className="font-sans text-body-sm text-on-surface-variant">
          Notifications are delivered by the ProCare backend. Realtime push is not supported.
        </span>
      </div>
    </div>
  );
}
