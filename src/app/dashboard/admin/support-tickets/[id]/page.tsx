"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { ArrowLeft, Loader2, Mail, Send, User } from "lucide-react";

import { PatientStatusPill } from "@/components/patient/patient-ui";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { adminSupportTicketsApi, type AdminSupportTicket } from "@/lib/api/admin";
import { useAuth } from "@/lib/auth/session";
import { supportTicketStatusLabel, supportTicketTone } from "@/lib/admin";
import { formatDhakaDateTime } from "@/lib/booking";

const STATUS_OPTIONS: Array<{ value: AdminSupportTicket["status"]; label: string }> = [
  { value: "open", label: "Open" },
  { value: "in_progress", label: "In Progress" },
  { value: "resolved", label: "Resolved" },
  { value: "closed", label: "Closed" },
];

export default function AdminSupportTicketDetailsPage() {
  const params = useParams<{ id: string }>();
  const ticketId = params.id;
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [statusTarget, setStatusTarget] = useState<AdminSupportTicket["status"] | null>(null);
  const [replyMessage, setReplyMessage] = useState("");
  const [replyError, setReplyError] = useState<string | null>(null);

  // Dedicated admin detail endpoint — paginated list-এর বাইরের ticket-ও পাওয়া যায়।
  const ticketQuery = useQuery({
    queryKey: ["admin-support-ticket-detail", ticketId],
    queryFn: async () => {
      const response = await adminSupportTicketsApi.get(ticketId);
      return response.data;
    },
    enabled: Boolean(ticketId) && user?.role === "admin",
    retry: false,
  });

  const replyMutation = useMutation({
    mutationFn: (message: string) => adminSupportTicketsApi.reply(ticketId, message),
    onSuccess: () => {
      toast.success("Reply sent.");
      setReplyMessage("");
      setReplyError(null);
      void queryClient.invalidateQueries({ queryKey: ["admin-support-ticket-detail", ticketId] });
      void queryClient.invalidateQueries({ queryKey: ["admin-support-tickets"] });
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

  const statusMutation = useMutation({
    mutationFn: (status: AdminSupportTicket["status"]) =>
      adminSupportTicketsApi.updateStatus(ticketId, status),
    onSuccess: () => {
      toast.success("Ticket status updated.");
      setStatusTarget(null);
      void queryClient.invalidateQueries({ queryKey: ["admin-support-ticket-detail", ticketId] });
      void queryClient.invalidateQueries({ queryKey: ["admin-support-tickets"] });
    },
    onError: (error) => {
      setStatusTarget(null);
      toast.error(getApiErrorMessage(error));
    },
  });

  if (user && user.role !== "admin") {
    return <ErrorState message="This page is available to administrators only." />;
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
          href="/dashboard/admin/support-tickets"
          className="inline-flex w-fit items-center gap-1.5 font-sans text-label-md text-deep-teal hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Support Tickets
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
          href="/dashboard/admin/support-tickets"
          className="inline-flex w-fit items-center gap-1.5 font-sans text-label-md text-deep-teal hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Support Tickets
        </Link>
        <EmptyState
          title="Ticket not found"
          description="No support ticket exists with this ID."
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <Link
            href="/dashboard/admin/support-tickets"
            className="inline-flex w-fit items-center gap-1.5 font-sans text-label-md text-deep-teal hover:text-primary"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Support Tickets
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

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-8">
          <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-5 lg:p-6">
            <h2 className="font-display text-title-lg text-on-surface">Ticket Message</h2>
            <p className="whitespace-pre-wrap wrap-break-word font-sans text-body-md text-on-surface">
              {ticket.message}
            </p>
          </section>

          <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-5 lg:p-6">
            <h2 className="font-display text-title-lg text-on-surface">Conversation History</h2>
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-background px-4 py-3">
                <span className="font-sans text-label-lg text-on-surface">
                  Submitted by {ticket.name}
                </span>
                <span className="font-sans text-body-sm tabular-nums text-on-surface-variant">
                  {formatDhakaDateTime(ticket.createdAt)}
                </span>
              </div>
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
                        {reply.authorRole === "admin" ? "Admin" : "Patient"}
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
                  No replies yet.
                </p>
              ) : null}
            </div>

            {ticket.status === "closed" ? (
              <p className="rounded-lg border border-outline bg-background px-4 py-3 font-sans text-body-sm text-on-surface-variant">
                This ticket is closed. Reopen it by changing the status before replying.
              </p>
            ) : (
              <form onSubmit={handleReplySubmit} className="flex flex-col gap-2" noValidate>
                <label htmlFor="admin-ticket-reply" className="font-sans text-label-md text-on-surface">
                  Reply to patient
                </label>
                <textarea
                  id="admin-ticket-reply"
                  rows={4}
                  value={replyMessage}
                  onChange={(event) => setReplyMessage(event.target.value)}
                  maxLength={2000}
                  placeholder="Write a reply to the patient..."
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

        <aside className="flex min-w-0 flex-col gap-6 lg:col-span-4">
          <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-5 lg:p-6">
            <h2 className="font-display text-title-lg text-on-surface">Requester</h2>
            <div className="flex items-start gap-2 rounded-lg bg-background p-4">
              <User className="mt-0.5 h-4 w-4 shrink-0 text-deep-teal" aria-hidden="true" />
              <div className="flex min-w-0 flex-col">
                <span className="font-sans text-body-sm text-on-surface-variant">Name</span>
                <span className="font-sans text-label-lg text-on-surface">{ticket.name}</span>
              </div>
            </div>
            <div className="flex items-start gap-2 rounded-lg bg-background p-4">
              <Mail className="mt-0.5 h-4 w-4 shrink-0 text-deep-teal" aria-hidden="true" />
              <div className="flex min-w-0 flex-col">
                <span className="font-sans text-body-sm text-on-surface-variant">Email</span>
                <span className="break-all font-sans text-body-sm text-on-surface">
                  {ticket.email}
                </span>
              </div>
            </div>
          </section>

          <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-5 lg:p-6">
            <h2 className="font-display text-title-lg text-on-surface">Update Status</h2>
            <div className="flex flex-col gap-2">
              {STATUS_OPTIONS.map((option) => {
                const current = ticket.status === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    disabled={current || statusMutation.isPending}
                    onClick={() => setStatusTarget(option.value)}
                    className={`flex items-center justify-between gap-2 rounded-lg border px-4 py-2.5 font-sans text-label-lg transition-colors ${
                      current
                        ? "border-deep-teal bg-soft-mint text-deep-teal"
                        : "border-outline text-on-surface hover:bg-surface-container disabled:opacity-60"
                    }`}
                  >
                    <span>{option.label}</span>
                    {current ? (
                      <span className="font-sans text-label-sm">Current</span>
                    ) : null}
                  </button>
                );
              })}
            </div>
            <p className="font-sans text-body-sm text-on-surface-variant">
              Ticket assignment and priority are not supported by the current backend.
            </p>
          </section>
        </aside>
      </div>

      <ConfirmDialog
        open={Boolean(statusTarget)}
        onOpenChange={(open) => {
          if (!open) setStatusTarget(null);
        }}
        title="Update ticket status"
        description={
          statusTarget
            ? `Ticket ${ticket.ticketReference} will be marked as ${supportTicketStatusLabel(
                statusTarget,
              )}.`
            : ""
        }
        confirmLabel="Update Status"
        isPending={statusMutation.isPending}
        onConfirm={() => {
          if (statusTarget) statusMutation.mutate(statusTarget);
        }}
      />
    </div>
  );
}
