"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";

import { PatientStatusPill } from "@/components/patient/patient-ui";
import { Pagination } from "@/components/ui/pagination";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { adminSupportTicketsApi } from "@/lib/api/admin";
import { useAuth } from "@/lib/auth/session";
import { supportTicketStatusLabel, supportTicketTone } from "@/lib/admin";
import { formatDhakaDateTime } from "@/lib/booking";

type StatusFilter = "all" | "open" | "in_progress" | "resolved" | "closed";

const STATUS_FILTERS: Array<{ key: StatusFilter; label: string }> = [
  { key: "all", label: "All" },
  { key: "open", label: "Open" },
  { key: "in_progress", label: "In Progress" },
  { key: "resolved", label: "Resolved" },
  { key: "closed", label: "Closed" },
];

export default function AdminSupportTicketsPage() {
  const { user } = useAuth();
  const [status, setStatus] = useState<StatusFilter>("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const ticketsQuery = useQuery({
    queryKey: ["admin-support-tickets", status, page],
    queryFn: () =>
      adminSupportTicketsApi.list({
        page,
        limit: 10,
        ...(status === "all" ? {} : { status }),
      }),
    enabled: user?.role === "admin",
  });

  if (user && user.role !== "admin") {
    return <ErrorState message="This page is available to administrators only." />;
  }

  const allTickets = ticketsQuery.data?.data ?? [];
  const total = ticketsQuery.data?.total ?? 0;
  const limit = ticketsQuery.data?.limit ?? 10;

  const tickets = allTickets.filter((ticket) => {
    const needle = search.trim().toLowerCase();
    if (!needle) return true;
    return (
      ticket.ticketReference.toLowerCase().includes(needle) ||
      ticket.subject.toLowerCase().includes(needle) ||
      ticket.name.toLowerCase().includes(needle) ||
      ticket.email.toLowerCase().includes(needle)
    );
  });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
          Support Management
        </h1>
        <p className="font-sans text-body-md text-on-surface-variant">
          {ticketsQuery.isLoading
            ? "Loading support tickets…"
            : ticketsQuery.isError
              ? "Support tickets unavailable"
              : `${total} support ticket${total === 1 ? "" : "s"}`}
        </p>
      </div>

      <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-4">
        <div className="flex items-center gap-1 overflow-x-auto" role="tablist" aria-label="Filter by ticket status">
          {STATUS_FILTERS.map((item) => {
            const active = status === item.key;
            return (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setStatus(item.key);
                  setPage(1);
                }}
                className={`shrink-0 rounded-full px-4 py-1.5 font-sans text-label-md transition-colors ${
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
        <label className="relative w-full lg:w-80">
          <span className="sr-only">Search support tickets</span>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-on-surface-variant"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search reference, subject or requester..."
            className="w-full rounded-full border border-outline bg-background py-1.5 pl-9 pr-4 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </label>
        {search.trim() ? (
          <span className="font-sans text-label-sm text-on-surface-variant">
            Search applies to the current page only.
          </span>
        ) : null}
      </section>

      {ticketsQuery.isLoading ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-20 w-full rounded-xl" />
          <Skeleton className="h-20 w-full rounded-xl" />
        </div>
      ) : ticketsQuery.isError ? (
        <ErrorState
          message={getApiErrorMessage(ticketsQuery.error)}
          onRetry={() => void ticketsQuery.refetch()}
        />
      ) : tickets.length === 0 ? (
        <EmptyState
          title="No support tickets found"
          description="Try a different status filter or search term."
        />
      ) : (
        <>
          {/* Desktop table */}
          <section className="hidden overflow-hidden rounded-xl border border-outline bg-surface lg:block">
            <table className="w-full border-collapse text-left">
              <thead className="border-b border-outline bg-background">
                <tr>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Reference</th>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Subject</th>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Requester</th>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Submitted</th>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Status</th>
                  <th className="px-5 py-3 text-right font-sans text-label-md text-on-surface-variant">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline">
                {tickets.map((ticket) => (
                  <tr key={ticket.id}>
                    <td className="px-5 py-4 font-sans text-label-md tabular-nums text-primary">
                      {ticket.ticketReference}
                    </td>
                    <td className="px-5 py-4 font-sans text-body-sm text-on-surface">
                      {ticket.subject}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex flex-col">
                        <span className="font-sans text-body-sm text-on-surface">{ticket.name}</span>
                        <span className="font-sans text-body-sm text-on-surface-variant">
                          {ticket.email}
                        </span>
                      </div>
                    </td>
                    <td className="px-5 py-4 font-sans text-body-sm tabular-nums text-on-surface">
                      {formatDhakaDateTime(ticket.createdAt)}
                    </td>
                    <td className="px-5 py-4">
                      <PatientStatusPill
                        label={supportTicketStatusLabel(ticket.status)}
                        tone={supportTicketTone(ticket.status)}
                      />
                    </td>
                    <td className="px-5 py-4 text-right">
                      <Link
                        href={`/dashboard/admin/support-tickets/${ticket.id}`}
                        className="inline-flex whitespace-nowrap rounded-full bg-deep-teal px-4 py-1.5 font-sans text-label-md text-on-primary transition-colors hover:bg-primary"
                      >
                        Open Ticket
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          {/* Mobile cards */}
          <div className="flex flex-col gap-3 lg:hidden">
            {tickets.map((ticket) => (
              <article
                key={ticket.id}
                className="flex flex-col gap-2 rounded-xl border border-outline bg-surface p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-sans text-label-md tabular-nums text-primary">
                    {ticket.ticketReference}
                  </span>
                  <PatientStatusPill
                    label={supportTicketStatusLabel(ticket.status)}
                    tone={supportTicketTone(ticket.status)}
                  />
                </div>
                <span className="font-sans text-body-sm text-on-surface">{ticket.subject}</span>
                <span className="font-sans text-body-sm text-on-surface-variant">
                  {ticket.name} • {ticket.email}
                </span>
                <span className="font-sans text-body-sm tabular-nums text-on-surface-variant">
                  {formatDhakaDateTime(ticket.createdAt)}
                </span>
                <div className="pt-1">
                  <Link
                    href={`/dashboard/admin/support-tickets/${ticket.id}`}
                    className="inline-flex rounded-full bg-deep-teal px-4 py-1.5 font-sans text-label-md text-on-primary"
                  >
                    Open Ticket
                  </Link>
                </div>
              </article>
            ))}
          </div>

          <Pagination page={page} limit={limit} total={total} onPageChange={setPage} />
        </>
      )}
    </div>
  );
}
