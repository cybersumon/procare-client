"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Search, ShieldCheck } from "lucide-react";

import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { Pagination } from "@/components/ui/pagination";
import { getApiErrorMessage } from "@/lib/api/client";
import { doctorApi } from "@/lib/api/doctor";
import { formatLocalDate } from "@/lib/booking";
import { summarizeDoctorPatients } from "@/lib/doctor";

const PAGE_SIZE = 10;

export default function DoctorPatientsPage() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const queueQuery = useQuery({
    queryKey: ["doctor-queue", "patients"],
    queryFn: () => doctorApi.queue({ limit: 50 }),
  });

  const appointments = useMemo(() => queueQuery.data?.data ?? [], [queueQuery.data]);
  const summaries = useMemo(() => summarizeDoctorPatients(appointments), [appointments]);

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!needle) return summaries;
    return summaries.filter((item) =>
      `${item.patientId} ${item.lastReference} ${item.primaryFacility}`.toLowerCase().includes(needle),
    );
  }, [summaries, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
          Patients
        </h1>
        <p className="font-sans text-body-md text-on-surface-variant">
          Patients with authorized appointments under your account.
        </p>
      </div>

      {/* Scope notice */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-mint-accent bg-soft-mint px-4 py-3">
        <span className="flex items-center gap-2 font-sans text-body-sm text-deep-teal">
          <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
          Scoped strictly to patients with authorized appointments under your account. Global patient
          search is disabled.
        </span>
        <span className="shrink-0 font-sans text-label-md tabular-nums text-deep-teal">
          {summaries.length} Authorized
        </span>
      </div>

      <section className="flex flex-wrap items-center justify-between gap-3">
        <label className="relative w-full sm:w-80">
          <span className="sr-only">Search authorized patients</span>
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
            placeholder="Search patient ID, reference or facility..."
            className="w-full rounded-full border border-outline bg-surface py-2 pl-9 pr-4 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </label>
        <span className="font-sans text-body-sm tabular-nums text-on-surface-variant">
          {filtered.length === 0
            ? "No patients"
            : `Showing ${(safePage - 1) * PAGE_SIZE + 1}–${Math.min(safePage * PAGE_SIZE, filtered.length)} of ${filtered.length} patients`}
        </span>
      </section>

      {queueQuery.isLoading ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-16 w-full rounded-xl" />
        </div>
      ) : queueQuery.isError ? (
        <ErrorState
          message={getApiErrorMessage(queueQuery.error)}
          onRetry={() => void queueQuery.refetch()}
        />
      ) : pageItems.length === 0 ? (
        <EmptyState
          title="No authorized patients"
          description="Patients appear here once they have an appointment assigned to you."
        />
      ) : (
        <>
          {/* Desktop table */}
          <section className="hidden overflow-hidden rounded-xl border border-outline bg-surface lg:block">
            <table className="w-full border-collapse text-left">
              <thead className="border-b border-outline bg-background">
                <tr>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Patient</th>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Authorized Visits</th>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Most Recent Visit</th>
                  <th className="px-5 py-3 font-sans text-label-md text-on-surface-variant">Primary Facility</th>
                  <th className="px-5 py-3 text-right font-sans text-label-md text-on-surface-variant">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline">
                {pageItems.map((item) => (
                  <tr key={item.patientId}>
                    <td className="px-5 py-4">
                      <div className="flex flex-col">
                        <span className="font-sans text-label-lg text-on-surface">
                          Patient {item.patientId.slice(-6)}
                        </span>
                        <span className="font-sans text-body-sm tabular-nums text-on-surface-variant">
                          ID: {item.patientId}
                        </span>
                      </div>
                    </td>
                    <td className="px-5 py-4 font-sans text-body-sm tabular-nums text-on-surface">
                      {item.visitCount} appointment{item.visitCount === 1 ? "" : "s"}
                    </td>
                    <td className="px-5 py-4 font-sans text-body-sm tabular-nums text-on-surface">
                      {formatLocalDate(item.lastVisitDate, { weekday: true, year: true })} (
                      {item.lastReference})
                    </td>
                    <td className="px-5 py-4 font-sans text-body-sm text-on-surface">
                      {item.primaryFacility}
                    </td>
                    <td className="px-5 py-4 text-right">
                      <Link
                        href={`/dashboard/doctor/patients/${item.patientId}${
                          item.activeAppointmentId ? `?appointmentId=${item.activeAppointmentId}` : ""
                        }`}
                        className="inline-flex whitespace-nowrap rounded-full bg-deep-teal px-4 py-1.5 font-sans text-label-md text-on-primary transition-colors hover:bg-primary"
                      >
                        View Patient Details
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          {/* Mobile cards */}
          <div className="flex flex-col gap-3 lg:hidden">
            {pageItems.map((item) => (
              <article
                key={item.patientId}
                className="flex items-center justify-between gap-3 rounded-xl border border-outline bg-surface p-4"
              >
                <div className="flex min-w-0 flex-col">
                  <span className="font-sans text-label-md tabular-nums text-deep-teal">
                    {item.visitCount} visit{item.visitCount === 1 ? "" : "s"}
                  </span>
                  <h2 className="truncate font-display text-title-md text-on-surface">
                    Patient {item.patientId.slice(-6)}
                  </h2>
                  <span className="truncate font-sans text-body-sm text-on-surface-variant">
                    Last: {formatLocalDate(item.lastVisitDate)} • {item.primaryFacility}
                  </span>
                </div>
                <Link
                  href={`/dashboard/doctor/patients/${item.patientId}${
                    item.activeAppointmentId ? `?appointmentId=${item.activeAppointmentId}` : ""
                  }`}
                  className="shrink-0 rounded-full bg-deep-teal px-4 py-1.5 font-sans text-label-md text-on-primary"
                >
                  Details
                </Link>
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

      <p className="font-sans text-body-sm text-on-surface-variant">
        Patient names and contact details are not exposed by the doctor appointment API. Only
        authorized references and visit metadata are shown.
      </p>
    </div>
  );
}
