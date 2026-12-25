"use client";

import { Printer } from "lucide-react";

import type { PrescriptionPrintData } from "@/lib/api/patient";
import { formatDhakaDateTime } from "@/lib/booking";

/**
 * Print-ready prescription view — real persisted data only।
 * Browser Print / Save as PDF ব্যবহার করে; কোনো fabricated signature বা credential নেই।
 */
export function PrescriptionPrintView({ data }: { data: PrescriptionPrintData }) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <span className="font-sans text-body-sm text-on-surface-variant">
          Use your browser&apos;s Print dialog and choose &quot;Save as PDF&quot; to download.
        </span>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 rounded-full bg-deep-teal px-4 py-2 font-sans text-label-md text-on-primary transition-colors hover:bg-primary"
        >
          <Printer className="h-4 w-4" aria-hidden="true" />
          Print / Save as PDF
        </button>
      </div>

      <article
        id="prescription-print-area"
        className="flex flex-col gap-5 rounded-xl border border-outline bg-white p-6 text-black print:rounded-none print:border-0 print:p-0"
      >
        {/* Header */}
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-black/20 pb-4">
          <div className="flex flex-col gap-0.5">
            <span className="font-display text-2xl font-bold text-deep-teal">ProCare</span>
            <span className="font-sans text-xs text-black/60">
              Telehealth &amp; Clinical Consultation Platform
            </span>
          </div>
          <div className="flex flex-col items-end gap-0.5 text-right">
            <span className="font-sans text-xs uppercase tracking-wider text-black/60">
              Prescription Reference
            </span>
            <span className="font-sans text-sm font-semibold tabular-nums">{data.reference}</span>
            {data.consultationDate ? (
              <span className="font-sans text-xs tabular-nums text-black/60">
                {formatDhakaDateTime(data.consultationDate)}
              </span>
            ) : null}
          </div>
        </header>

        {/* Doctor & patient */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-0.5">
            <span className="font-sans text-xs uppercase tracking-wider text-black/60">
              Prescribing Doctor
            </span>
            <span className="font-display text-lg font-semibold">{data.doctor.name}</span>
            {data.doctor.specialty ? (
              <span className="font-sans text-sm">{data.doctor.specialty}</span>
            ) : null}
            {data.doctor.qualifications ? (
              <span className="font-sans text-sm text-black/70">{data.doctor.qualifications}</span>
            ) : null}
            {data.doctor.registrationNumber ? (
              <span className="font-sans text-sm tabular-nums text-black/70">
                BMDC Reg. No: {data.doctor.registrationNumber}
              </span>
            ) : null}
            {data.doctor.clinic ? (
              <span className="font-sans text-sm text-black/70">
                {data.doctor.clinic}
                {data.doctor.city ? `, ${data.doctor.city}` : ""}
              </span>
            ) : null}
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="font-sans text-xs uppercase tracking-wider text-black/60">Patient</span>
            <span className="font-display text-lg font-semibold">{data.patientName}</span>
            {data.bookingReference ? (
              <span className="font-sans text-sm tabular-nums text-black/70">
                Booking: {data.bookingReference}
              </span>
            ) : null}
            {data.facility ? (
              <span className="font-sans text-sm text-black/70">{data.facility}</span>
            ) : null}
            {data.mode ? (
              <span className="font-sans text-sm text-black/70">
                {data.mode === "online" ? "Online consultation" : "In-person visit"}
              </span>
            ) : null}
          </div>
        </section>

        {/* Diagnosis */}
        {data.diagnosis ? (
          <section className="flex flex-col gap-1">
            <span className="font-sans text-xs uppercase tracking-wider text-black/60">Diagnosis</span>
            <p className="whitespace-pre-wrap font-sans text-sm">{data.diagnosis}</p>
          </section>
        ) : null}

        {/* Medicines */}
        <section className="flex flex-col gap-2">
          <span className="font-sans text-xs uppercase tracking-wider text-black/60">
            Prescribed Medicines
          </span>
          {data.prescriptions.length === 0 ? (
            <p className="font-sans text-sm text-black/70">No medicines prescribed.</p>
          ) : (
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-black/30">
                  <th className="py-2 pr-2 font-sans text-xs font-semibold">#</th>
                  <th className="py-2 pr-2 font-sans text-xs font-semibold">Medicine</th>
                  <th className="py-2 pr-2 font-sans text-xs font-semibold">Strength</th>
                  <th className="py-2 pr-2 font-sans text-xs font-semibold">Dosage</th>
                  <th className="py-2 pr-2 font-sans text-xs font-semibold">Frequency</th>
                  <th className="py-2 pr-2 font-sans text-xs font-semibold">Duration</th>
                  <th className="py-2 pr-2 font-sans text-xs font-semibold">Route</th>
                  <th className="py-2 font-sans text-xs font-semibold">Instructions</th>
                </tr>
              </thead>
              <tbody>
                {data.prescriptions.map((item, index) => (
                  <tr key={`${item.name}-${index}`} className="border-b border-black/10 align-top">
                    <td className="py-2 pr-2 font-sans text-sm tabular-nums">{index + 1}</td>
                    <td className="py-2 pr-2 font-sans text-sm font-semibold">{item.name}</td>
                    <td className="py-2 pr-2 font-sans text-sm">{item.strength ?? "—"}</td>
                    <td className="py-2 pr-2 font-sans text-sm">{item.dosage ?? "—"}</td>
                    <td className="py-2 pr-2 font-sans text-sm">{item.frequency ?? "—"}</td>
                    <td className="py-2 pr-2 font-sans text-sm">{item.duration ?? "—"}</td>
                    <td className="py-2 pr-2 font-sans text-sm">{item.route ?? "—"}</td>
                    <td className="py-2 font-sans text-sm">{item.instructions ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        {/* Advice */}
        {data.clinicalAdvice ? (
          <section className="flex flex-col gap-1">
            <span className="font-sans text-xs uppercase tracking-wider text-black/60">
              Clinical Advice
            </span>
            <p className="whitespace-pre-wrap font-sans text-sm">{data.clinicalAdvice}</p>
          </section>
        ) : null}

        {/* Follow-up */}
        {data.followUpDate ? (
          <section className="flex flex-col gap-1">
            <span className="font-sans text-xs uppercase tracking-wider text-black/60">
              Follow-up Date
            </span>
            <p className="font-sans text-sm tabular-nums">{data.followUpDate}</p>
          </section>
        ) : null}

        <footer className="flex flex-col gap-1 border-t border-black/20 pt-3">
          <span className="font-sans text-xs text-black/60">
            This prescription was recorded during a ProCare consultation. It is not a legal
            electronic signature and does not replace in-person clinical judgement.
          </span>
          {data.finalizedAt ? (
            <span className="font-sans text-xs tabular-nums text-black/60">
              Finalized: {formatDhakaDateTime(data.finalizedAt)}
            </span>
          ) : null}
        </footer>
      </article>
    </div>
  );
}
