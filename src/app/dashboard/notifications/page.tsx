"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import {
  BellOff,
  CalendarCheck,
  CheckCheck,
  CheckCircle2,
  Receipt,
  ShieldCheck,
} from "lucide-react";

import { PatientStatusPill } from "@/components/patient/patient-ui";
import { Pagination } from "@/components/ui/pagination";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { notificationsApi, type PatientNotification } from "@/lib/api/patient";
import { formatDhakaDateTime } from "@/lib/booking";

type NotificationFilter = "all" | "unread";

const FILTERS: Array<{ key: NotificationFilter; label: string }> = [
  { key: "all", label: "All" },
  { key: "unread", label: "Unread" },
];

function iconFor(notification: PatientNotification) {
  if (notification.resourceType === "payment") return Receipt;
  if (notification.resourceType === "consultation") return ShieldCheck;
  if (notification.type === "appointment_booked" || notification.type === "appointment_rescheduled") {
    return CalendarCheck;
  }
  return CheckCircle2;
}

function categoryLabel(notification: PatientNotification): string {
  if (notification.resourceType === "payment") return "Payment";
  if (notification.resourceType === "consultation") return "Consultation";
  if (notification.resourceType === "appointment") return "Appointment";
  return "System";
}

/** Notification resource → authorized in-app destination (নাহলে null)। */
function destinationFor(notification: PatientNotification): { href: string; label: string } | null {
  if (notification.resourceType === "appointment" && notification.resourceId) {
    return { href: `/dashboard/appointments/${notification.resourceId}`, label: "View" };
  }
  if (notification.resourceType === "payment") {
    return { href: "/dashboard/payments", label: "Receipt" };
  }
  if (notification.resourceType === "consultation" && notification.resourceId) {
    return { href: `/dashboard/appointments/${notification.resourceId}`, label: "Details" };
  }
  return null;
}

export default function PatientNotificationsPage() {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<NotificationFilter>("all");
  const [page, setPage] = useState(1);

  const notificationsQuery = useQuery({
    queryKey: ["patient-notifications", filter, page],
    queryFn: () =>
      notificationsApi.list({
        page,
        limit: 10,
        readStatus: filter === "unread" ? "unread" : "all",
      }),
  });

  const unreadQuery = useQuery({
    queryKey: ["notifications-unread-count"],
    queryFn: () => notificationsApi.unreadCount(),
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["patient-notifications"] });
    void queryClient.invalidateQueries({ queryKey: ["notifications-unread-count"] });
  };

  const markReadMutation = useMutation({
    mutationFn: (id: string) => notificationsApi.markRead(id),
    onSuccess: invalidate,
    onError: (error) => toast.error(getApiErrorMessage(error)),
  });

  const markAllMutation = useMutation({
    mutationFn: () => notificationsApi.markAllRead(),
    onSuccess: (result) => {
      toast.success(
        result.modifiedCount > 0
          ? `${result.modifiedCount} notification${result.modifiedCount === 1 ? "" : "s"} marked as read.`
          : "No unread notifications.",
      );
      invalidate();
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  });

  const notifications = notificationsQuery.data?.data ?? [];
  const unreadCount = unreadQuery.data?.count ?? 0;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <span className="font-sans text-label-md uppercase tracking-wider text-primary">
            Alerts &amp; Updates
          </span>
          <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
            Notifications
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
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
                      : "text-on-surface-variant hover:text-on-surface"
                  }`}
                >
                  {item.label}
                  {item.key === "unread" && unreadCount > 0 ? ` (${unreadCount})` : ""}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => markAllMutation.mutate()}
            disabled={markAllMutation.isPending || unreadCount === 0}
            className="inline-flex items-center gap-1.5 rounded-full border border-outline bg-surface px-4 py-2 font-sans text-label-md text-on-surface transition-colors hover:bg-surface-container disabled:cursor-not-allowed disabled:opacity-60"
          >
            <CheckCheck className="h-4 w-4" aria-hidden="true" />
            Mark all read
          </button>
        </div>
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
          title="You're all caught up"
          description="New appointment, payment and consultation updates will appear here."
        />
      ) : (
        <>
          <div className="flex flex-col gap-3">
            {notifications.map((notification) => {
              const Icon = iconFor(notification);
              const destination = destinationFor(notification);
              return (
                <article
                  key={notification.id}
                  className={`flex flex-col gap-3 rounded-xl border p-4 lg:flex-row lg:items-start lg:justify-between lg:p-5 ${
                    notification.isRead
                      ? "border-outline bg-surface"
                      : "border-mint-accent bg-soft-mint"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <span
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                        notification.isRead
                          ? "bg-background text-on-surface-variant"
                          : "bg-deep-teal text-on-primary"
                      }`}
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div className="flex min-w-0 flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <PatientStatusPill
                          label={categoryLabel(notification)}
                          tone={notification.isRead ? "muted" : "success"}
                        />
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
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {!notification.isRead ? (
                      <button
                        type="button"
                        onClick={() => markReadMutation.mutate(notification.id)}
                        disabled={markReadMutation.isPending}
                        className="rounded-full border border-outline bg-surface px-4 py-1.5 font-sans text-label-md text-on-surface transition-colors hover:bg-surface-container disabled:opacity-60"
                      >
                        Mark read
                      </button>
                    ) : null}
                    {destination ? (
                      <Link
                        href={destination.href}
                        className="rounded-full bg-deep-teal px-4 py-1.5 font-sans text-label-md text-on-primary transition-colors hover:bg-primary"
                      >
                        {destination.label}
                      </Link>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>

          <Pagination
            page={page}
            limit={notificationsQuery.data?.limit ?? 10}
            total={notificationsQuery.data?.total ?? 0}
            onPageChange={setPage}
          />
        </>
      )}
    </div>
  );
}
