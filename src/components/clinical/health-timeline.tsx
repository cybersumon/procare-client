"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  CalendarClock,
  CalendarDays,
  ChevronRight,
  FileText,
  Stethoscope,
} from "lucide-react";

import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { appointmentsApi } from "@/lib/api/appointments";
import { consultationsApi } from "@/lib/api/patient";
import { medicalDocumentsApi } from "@/lib/api/medical-documents";
import { formatDhakaDateTime } from "@/lib/booking";
import { cn } from "@/lib/utils";

type TimelineKind = "appointment" | "consultation" | "document" | "follow_up";

interface TimelineEntry {
  id: string;
  kind: TimelineKind;
  title: string;
  subtitle: string;
  timestamp: string;
  href?: string;
  meta?: string;
}

const KIND_META: Record<
  TimelineKind,
  { label: string; icon: typeof CalendarDays; className: string }
> = {
  appointment: {
    label: "Appointment",
    icon: CalendarDays,
    className: "border-outline bg-surface-container text-on-surface-variant",
  },
  consultation: {
    label: "Consultation",
    icon: Stethoscope,
    className: "border-mint-accent bg-soft-mint text-deep-teal",
  },
  document: {
    label: "Document",
    icon: FileText,
    className: "border-info/30 bg-info/10 text-info",
  },
  follow_up: {
    label: "Follow-up",
    icon: CalendarClock,
    className: "border-warning/30 bg-warning/10 text-warning",
  },
};

const FILTERS: Array<{ key: "all" | TimelineKind; label: string }> = [
  { key: "all", label: "All" },
  { key: "appointment", label: "Appointments" },
  { key: "consultation", label: "Consultations" },
  { key: "document", label: "Documents" },
  { key: "follow_up", label: "Follow-ups" },
];

/**
 * Unified patient health timeline — authorized existing records একত্রে দেখায়।
 * সব ডেটা বর্তমান patient-এর নিজের API থেকে আসে (server-side ownership enforced)।
 * কোনো নতুন endpoint বা অনুমানিত record নেই।
 */
export function HealthTimeline() {
  const [filter, setFilter] = useState<"all" | TimelineKind>("all");

  const appointmentsQuery = useQuery({
    queryKey: ["patient-appointments", "timeline"],
    queryFn: () => appointmentsApi.mine({ limit: 50 }),
  });

  const consultationsQuery = useQuery({
    queryKey: ["patient-consultations", "timeline"],
    queryFn: () => consultationsApi.history({ limit: 50 }),
  });

  const documentsQuery = useQuery({
    queryKey: ["medical-documents", "timeline"],
    queryFn: () => medicalDocumentsApi.list({ limit: 50 }),
  });

  const isLoading =
    appointmentsQuery.isLoading || consultationsQuery.isLoading || documentsQuery.isLoading;
  const isError =
    appointmentsQuery.isError || consultationsQuery.isError || documentsQuery.isError;
  const error = appointmentsQuery.error ?? consultationsQuery.error ?? documentsQuery.error;

  const entries = useMemo<TimelineEntry[]>(() => {
    const list: TimelineEntry[] = [];

    for (const appointment of appointmentsQuery.data?.data ?? []) {
      list.push({
        id: `appointment-${appointment.id}`,
        kind: "appointment",
        title: `${appointment.doctorName} · ${appointment.mode === "online" ? "Online" : "In-person"}`,
        subtitle: `${appointment.clinic} · ${appointment.status.replace(/_/g, " ")}`,
        timestamp: appointment.startAt,
        href: `/dashboard/appointments/${appointment.id}`,
        meta: appointment.bookingReference,
      });
    }

    for (const consultation of consultationsQuery.data?.data ?? []) {
      const hasPrescription = consultation.prescriptions.length > 0;
      list.push({
        id: `consultation-${consultation.consultationId}`,
        kind: "consultation",
        title: hasPrescription
          ? `${consultation.prescriptions.length} prescription${consultation.prescriptions.length === 1 ? "" : "s"} recorded`
          : "Clinical visit summary",
        subtitle: `${consultation.doctorName} · ${consultation.clinic}`,
        timestamp: consultation.date,
        href: "/dashboard/medical-records",
        meta: consultation.diagnosis ?? undefined,
      });

      // Follow-up event — doctor-নির্ধারিত তারিখ থাকলে timeline-এ আলাদা entry।
      if (consultation.followUpDate) {
        list.push({
          id: `followup-${consultation.consultationId}`,
          kind: "follow_up",
          title: `Follow-up with ${consultation.doctorName}`,
          subtitle: consultation.clinic,
          timestamp: consultation.followUpDate,
          href: consultation.doctorId
            ? `/doctors/${consultation.doctorId}/book?followUpOf=${consultation.appointmentId}`
            : undefined,
        });
      }
    }

    for (const document of documentsQuery.data?.data ?? []) {
      list.push({
        id: `document-${document.id}`,
        kind: "document",
        title: document.title,
        subtitle: `${document.category.replace(/_/g, " ")} · ${document.originalFilename}`,
        timestamp: document.createdAt,
        href: "/dashboard/medical-records",
      });
    }

    return list.sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
    );
  }, [appointmentsQuery.data, consultationsQuery.data, documentsQuery.data]);

  const visible = useMemo(
    () => (filter === "all" ? entries : entries.filter((entry) => entry.kind === filter)),
    [entries, filter],
  );

  // প্রতিটি filter-এ কত entry আছে — শূন্য হলে tab disabled দেখাই।
  const counts = useMemo(() => {
    const map: Record<string, number> = { all: entries.length };
    for (const entry of entries) {
      map[entry.kind] = (map[entry.kind] ?? 0) + 1;
    }
    return map;
  }, [entries]);

  // মাস অনুযায়ী গ্রুপ করি — দীর্ঘ timeline পড়া সহজ হয়।
  const grouped = useMemo(() => {
    const groups: Array<{ key: string; label: string; items: TimelineEntry[] }> = [];
    for (const entry of visible) {
      const date = new Date(entry.timestamp);
      const key = Number.isNaN(date.getTime())
        ? "unknown"
        : `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
      const label = Number.isNaN(date.getTime())
        ? "Unknown date"
        : new Intl.DateTimeFormat("en-GB", {
            timeZone: "Asia/Dhaka",
            month: "long",
            year: "numeric",
          }).format(date);
      const existing = groups.find((group) => group.key === key);
      if (existing) existing.items.push(entry);
      else groups.push({ key, label, items: [entry] });
    }
    return groups;
  }, [visible]);

  if (isLoading) {
    return (
      <div className="flex flex-col gap-3">
        <Skeleton className="h-20 rounded-xl" />
        <Skeleton className="h-20 rounded-xl" />
        <Skeleton className="h-20 rounded-xl" />
      </div>
    );
  }

  if (isError) {
    return (
      <ErrorState
        message={getApiErrorMessage(error)}
        onRetry={() => {
          void appointmentsQuery.refetch();
          void consultationsQuery.refetch();
          void documentsQuery.refetch();
        }}
      />
    );
  }

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h2 className="font-display text-title-lg text-on-surface">Health timeline</h2>
          <p className="font-sans text-body-sm text-on-surface-variant">
            Appointments, consultations, prescriptions, documents and follow-ups in one place.
          </p>
        </div>
        <div
          role="tablist"
          aria-label="Filter health timeline"
          className="flex w-fit items-center gap-1 overflow-x-auto rounded-full border border-outline bg-surface p-1"
        >
          {FILTERS.map((item) => {
            const active = filter === item.key;
            const count = counts[item.key] ?? 0;
            return (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(item.key)}
                className={cn(
                  "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 font-sans text-label-md transition-colors",
                  active
                    ? "bg-deep-teal text-on-primary"
                    : "text-on-surface-variant hover:text-on-surface",
                )}
              >
                <span>{item.label}</span>
                <span
                  className={cn(
                    "rounded-full px-1.5 text-label-sm tabular-nums",
                    active ? "bg-on-primary/20 text-on-primary" : "bg-surface-container text-on-surface-variant",
                  )}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {visible.length === 0 ? (
        <EmptyState
          title="No health events yet"
          description="Your appointments, consultations, documents and follow-ups will appear here."
        />
      ) : (
        <div className="flex flex-col gap-6">
          {grouped.map((group) => (
            <div key={group.key} className="flex flex-col gap-3">
              <h3 className="font-sans text-label-md uppercase tracking-wider text-on-surface-variant">
                {group.label}
              </h3>
              <ol className="relative flex flex-col gap-3 border-l border-outline pl-5">
                {group.items.map((entry) => {
                  const meta = KIND_META[entry.kind];
                  const Icon = meta.icon;
                  const content = (
                    <div className="flex items-start gap-3 rounded-xl border border-outline bg-surface p-4 shadow-soft transition-shadow hover:shadow-elevated">
                      <span
                        className={cn(
                          "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border",
                          meta.className,
                        )}
                      >
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-sans text-label-md text-on-surface-variant">
                            {meta.label}
                          </span>
                          <span className="font-sans text-label-md tabular-nums text-on-surface-variant">
                            {formatDhakaDateTime(entry.timestamp)}
                          </span>
                        </div>
                        <span className="font-display text-title-md text-on-surface">
                          {entry.title}
                        </span>
                        <span className="font-sans text-body-sm text-on-surface-variant">
                          {entry.subtitle}
                        </span>
                        {entry.meta ? (
                          <span className="font-sans text-label-md text-on-surface-variant">
                            {entry.meta}
                          </span>
                        ) : null}
                      </div>
                      {entry.href ? (
                        <ChevronRight
                          className="mt-1 h-4 w-4 shrink-0 text-on-surface-variant"
                          aria-hidden="true"
                        />
                      ) : null}
                    </div>
                  );

                  return (
                    <li key={entry.id} className="relative">
                      <span
                        className="absolute left-[-1.6rem] top-5 h-2.5 w-2.5 rounded-full border-2 border-surface bg-deep-teal"
                        aria-hidden="true"
                      />
                      {entry.href ? (
                        <Link
                          href={entry.href}
                          className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        >
                          {content}
                        </Link>
                      ) : (
                        content
                      )}
                    </li>
                  );
                })}
              </ol>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
