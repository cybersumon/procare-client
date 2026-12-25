"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { ArrowLeft, Loader2, Send } from "lucide-react";

import { PatientStatusPill } from "@/components/patient/patient-ui";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { supportApi } from "@/lib/api/patient";
import { useAuth } from "@/lib/auth/session";
import { supportTicketStatusLabel, supportTicketTone } from "@/lib/admin";
import { formatDhakaDateTime } from "@/lib/booking";

export default function PatientSupportTicketDetailsPage() {
  const params = useParams<{ id: string }>();
  const ticketId = params.id;
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [replyMessage, setReplyMessage] = useState("");
  const [replyError, setReplyError] = useState<string | null>(null);

  const ticketQuery = useQuery({
    queryKey: ["patient-support-ticket", ticketId],
    queryFn: async () => {
      const response = await supportApi.getMine(ticketId);
      return response.data;
    },
    enabled: Boolean(ticketId) && user?.role === "user",
    retry: false,
  });

  const replyMutation = useMutation({
    mutationFn: (message: string) => supportApi.replyMine(ticketId, message),
    onSuccess: () => {
      toast.success("Reply sent.");
      setReplyMessage("");
      setReplyError(null);
      void queryClient.invalidateQueries({ queryKey: ["patient-support-ticket", ticketId] });
      void queryClient.invalidateQueries({ queryKey: ["patient-support-tickets"] });
    },
    onError: (error) => {
      const message = getApiErrorMessage(error);
      setReplyError(message);
      toast.error(message);
    },
  });

  const handleReplySubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (replyMutation.isPending) return;
    const trimmed = replyMessage.trim();
    if (!trimmed) {
      setReplyError("Reply message cannot be empty.");
      return;
    }
    if (trimmed.length > 2000) {
      setReplyError("Reply must be 2000 characters or fewer.");
      return;
    }
    setReplyError(null);
    replyMutation.mutate(trimmed);
  };

  if (user && user.role !== "user") {
    return <ErrorState message="This page is available to patients only." />;
  }

  if (ticketQuery.isLoading) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-32 w-full rounded-xl" />
        <Skeleton className="h-48 w-full rounded-xl" />
      </div>
    );
  }

  if (ticketQuery.isError) {
    return (
      <div className="flex flex-col gap-4">
        <Link
          href="/dashboard/support"
          className="inline-flex w-fit items-center gap-1.5 font-sans text-label-md text-deep-teal hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Support Center
        </Link>
        <ErrorState
          message={getApiErrorMessage(ticketQuery.error)}
          onRetry={() => void ticketQuery.refetch()}
        />
      </div>
    );
  }

  const ticket = ticketQuery.data;

  if (!ticket) {
    return (
      <div className="flex flex-col gap-4">
        <Link
          href="/dashboard/support"
          className="inline-flex w-fit items-center gap-1.5 font-sans text-label-md text-deep-teal hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Support Center
        </Link>
        <EmptyState
          title="Ticket not found"
          description="This support ticket does not exist or does not belong to your account."
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <Link
            href="/dashboard/support"
            className="inline-flex w-fit items-center gap-1.5 font-sans text-label-md text-deep-teal hover:text-primary"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Support Center
          </Link>
          <span className="font-sans text-label-md uppercase tracking-wider tabular-nums text-primary">
            Ticket {ticket.ticketReference}
          </span>
          <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
            {ticket.subject}
          </h1>
        </div>
        <PatientStatusPill
          label={supportTicketStatusLabel(ticket.status)}
          tone={supportTicketTone(ticket.status)}
        />
      </div>

      <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-5 lg:p-6">
        <h2 className="font-display text-title-lg text-on-surface">Your Message</h2>
        <p className="whitespace-pre-wrap break-words font-sans text-body-md text-on-surface">
          {ticket.message}
        </p>
        <span className="font-sans text-body-sm tabular-nums text-on-surface-variant">
          Submitted {formatDhakaDateTime(ticket.createdAt)}
        </span>
      </section>

      <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-5 lg:p-6">
        <h2 className="font-display text-title-lg text-on-surface">Conversation</h2>
        <div className="flex flex-col gap-2">
          {(ticket.replies ?? []).map((reply) => (
            <article
              key={reply.id}
              className={`flex flex-col gap-1 rounded-lg border px-4 py-3 ${
                reply.authorRole === "admin"
                  ? "border-mint-accent bg-soft-mint"
                  : "border-outline bg-background"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-sans text-label-md text-on-surface">
                  {reply.authorName}
                  <span className="ml-2 rounded-full border border-outline bg-surface px-2 py-0.5 font-sans text-label-sm text-on-surface-variant">
                    {reply.authorRole === "admin" ? "ProCare Support" : "You"}
                  </span>
                </span>
                <span className="font-sans text-body-sm tabular-nums text-on-surface-variant">
                  {formatDhakaDateTime(reply.createdAt)}
                </span>
              </div>
              <p className="whitespace-pre-wrap break-words font-sans text-body-sm text-on-surface">
                {reply.message}
              </p>
            </article>
          ))}
          {(ticket.replies ?? []).length === 0 ? (
            <p className="rounded-lg border border-dashed border-outline bg-background px-4 py-3 font-sans text-body-sm text-on-surface-variant">
              No replies yet. The ProCare team will respond here.
            </p>
          ) : null}
        </div>

        {ticket.status === "closed" ? (
          <p className="rounded-lg border border-outline bg-background px-4 py-3 font-sans text-body-sm text-on-surface-variant">
            This ticket is closed and can no longer receive replies. Submit a new ticket if you need
            further help.
          </p>
        ) : (
          <form onSubmit={handleReplySubmit} className="flex flex-col gap-2" noValidate>
            <label htmlFor="patient-ticket-reply" className="font-sans text-label-md text-on-surface">
              Add a reply
            </label>
            <textarea
              id="patient-ticket-reply"
              rows={4}
              value={replyMessage}
              onChange={(event) => setReplyMessage(event.target.value)}
              maxLength={2000}
              placeholder="Write your reply..."
              aria-invalid={Boolean(replyError)}
              className="w-full rounded-md border border-outline bg-surface px-3 py-2 font-sans text-body-sm text-foreground placeholder:text-secondary-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-invalid:border-error"
            />
            {replyError ? (
              <p role="alert" className="font-sans text-body-sm text-error">
                {replyError}
              </p>
            ) : null}
            <button
              type="submit"
              disabled={replyMutation.isPending}
              className="inline-flex w-fit items-center gap-2 rounded-full bg-deep-teal px-5 py-2 font-sans text-label-md text-on-primary transition-colors hover:bg-primary disabled:cursor-not-allowed disabled:opacity-60"
            >
              {replyMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="h-4 w-4" aria-hidden="true" />
              )}
              {replyMutation.isPending ? "Sending…" : "Send Reply"}
            </button>
          </form>
        )}
      </section>
    </div>
  );
}
