"use client";

import { useQuery } from "@tanstack/react-query";
import { Clock, Loader2, RefreshCw, Video, XCircle } from "lucide-react";

import { JoinConsultationButton } from "@/components/patient/join-consultation-button";
import { getApiErrorMessage } from "@/lib/api/client";
import { consultationsApi } from "@/lib/api/patient";

const READINESS_COPY: Record<
  string,
  { label: string; description: string; tone: string }
> = {
  not_started: {
    label: "Waiting for the doctor",
    description:
      "The doctor has not started the video meeting yet. This panel checks every 10 seconds.",
    tone: "border-warning/30 bg-warning/10 text-warning",
  },
  preparing: {
    label: "Meeting is being prepared",
    description: "The doctor started the meeting and the room is being set up. Please wait.",
    tone: "border-info/30 bg-info/10 text-info",
  },
  ready: {
    label: "Ready to join",
    description: "The doctor is ready. Join the consultation now.",
    tone: "border-mint-accent bg-soft-mint text-deep-teal",
  },
  closed: {
    label: "Meeting closed",
    description: "This consultation meeting has ended.",
    tone: "border-outline bg-surface-container text-on-surface-variant",
  },
};

/**
 * Virtual waiting room — existing appointment detail page-এ render হয়।
 * Readiness কেবল backend meeting record থেকে আসে; room URL/token এখানে কখনো দেখানো হয় না।
 * Join action আগের JoinConsultationButton-ই ব্যবহার করে (নতুন video architecture নেই)।
 */
export function WaitingRoom({ appointmentId }: { appointmentId: string }) {
  const statusQuery = useQuery({
    queryKey: ["meeting-status", appointmentId],
    queryFn: () => consultationsApi.meetingStatus(appointmentId),
    refetchInterval: 10_000,
    retry: false,
  });

  if (statusQuery.isLoading) {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-outline bg-background p-4 font-sans text-body-sm text-on-surface-variant">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        Checking consultation room…
      </div>
    );
  }

  if (statusQuery.isError) {
    return (
      <div className="flex flex-col gap-2 rounded-lg border border-outline bg-background p-4">
        <span className="font-sans text-body-sm text-on-surface-variant">
          {getApiErrorMessage(statusQuery.error)}
        </span>
        <button
          type="button"
          onClick={() => void statusQuery.refetch()}
          className="inline-flex w-fit items-center gap-1.5 rounded-full border border-outline px-4 py-2 font-sans text-label-md text-on-surface transition-colors hover:bg-surface-container"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Retry
        </button>
      </div>
    );
  }

  const status = statusQuery.data?.data;
  if (!status) return null;

  const copy = READINESS_COPY[status.readiness] ?? READINESS_COPY.not_started;
  const Icon =
    status.readiness === "ready"
      ? Video
      : status.readiness === "closed"
        ? XCircle
        : Clock;

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-outline bg-background p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="font-sans text-label-md uppercase tracking-wider text-primary">
          Virtual waiting room
        </span>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-sans text-label-md ${copy.tone}`}
        >
          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
          {copy.label}
        </span>
      </div>

      <p className="font-sans text-body-sm text-on-surface-variant">{copy.description}</p>

      {status.readiness === "ready" && status.canJoin ? (
        <JoinConsultationButton
          appointmentId={appointmentId}
          className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-deep-teal px-5 py-3 font-sans text-label-lg text-on-primary transition-colors hover:bg-primary disabled:cursor-not-allowed disabled:opacity-70"
        />
      ) : null}

      {status.readiness === "ready" && !status.canJoin ? (
        <p className="font-sans text-body-sm text-on-surface-variant">
          The doctor is ready. Only the owning patient can join this consultation.
        </p>
      ) : null}

      {status.readiness === "not_started" ? (
        <p className="font-sans text-body-sm text-on-surface-variant">
          Keep this page open. You will be able to join as soon as the doctor starts the meeting.
        </p>
      ) : null}

      {status.readiness === "closed" ? (
        <p className="font-sans text-body-sm text-on-surface-variant">
          If you were disconnected, contact the doctor or book a follow-up appointment.
        </p>
      ) : null}
    </div>
  );
}
