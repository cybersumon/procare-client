"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { CheckCircle2, LifeBuoy, Loader2, Send } from "lucide-react";

import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { getApiErrorMessage } from "@/lib/api/client";
import { supportApi } from "@/lib/api/patient";
import { useAuth } from "@/lib/auth/session";

interface TicketFormState {
  subject: string;
  message: string;
}

interface TicketFormErrors {
  subject?: string;
  message?: string;
}

export default function PatientSupportPage() {
  const { user } = useAuth();
  const [form, setForm] = useState<TicketFormState>({ subject: "", message: "" });
  const [errors, setErrors] = useState<TicketFormErrors>({});
  const [createdTicket, setCreatedTicket] = useState<{
    ticketReference: string;
    status: string;
  } | null>(null);

  const createMutation = useMutation({
    mutationFn: () => {
      if (!user) throw new Error("Authentication required.");
      // Backend idempotency key চায় — একই submission-এ একই key রাখি যাতে duplicate না হয়।
      const idempotencyKey = crypto.randomUUID();
      return supportApi.create(
        {
          name: user.name,
          email: user.email,
          subject: form.subject.trim(),
          message: form.message.trim(),
        },
        idempotencyKey,
      );
    },
    onSuccess: (result) => {
      setCreatedTicket(result.data);
      setForm({ subject: "", message: "" });
      setErrors({});
      toast.success("Support ticket submitted.");
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  });

  const validate = (): boolean => {
    const next: TicketFormErrors = {};
    if (form.subject.trim().length < 3) {
      next.subject = "Subject must be at least 3 characters.";
    }
    if (form.message.trim().length < 10) {
      next.message = "Message must be at least 10 characters.";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (createMutation.isPending) return;
    if (!validate()) return;
    createMutation.mutate();
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <span className="font-sans text-label-md uppercase tracking-wider text-primary">
          Patient Helpdesk
        </span>
        <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
          Support Center
        </h1>
        <p className="font-sans text-body-md text-on-surface-variant">
          Submit a support request to the ProCare team. You will receive a ticket reference after
          submission.
        </p>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <section className="flex flex-col gap-4 rounded-xl border border-outline bg-surface p-5 lg:col-span-7 lg:p-6">
          <h2 className="font-display text-title-lg text-on-surface">Create Support Ticket</h2>

          {createdTicket ? (
            <div
              role="status"
              className="flex items-start gap-3 rounded-lg border border-mint-accent bg-soft-mint p-4"
            >
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" aria-hidden="true" />
              <div className="flex flex-col gap-0.5">
                <span className="font-sans text-label-lg text-deep-teal">
                  Ticket submitted successfully
                </span>
                <span className="font-sans text-body-sm text-on-surface">
                  Reference:{" "}
                  <strong className="tabular-nums">{createdTicket.ticketReference}</strong> • Status:{" "}
                  {createdTicket.status}
                </span>
                <span className="font-sans text-body-sm text-on-surface-variant">
                  Keep this reference for future correspondence with the ProCare team.
                </span>
              </div>
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
            <FormField id="ticket-subject" label="Subject" error={errors.subject} required>
              <Input
                id="ticket-subject"
                value={form.subject}
                onChange={(event) => setForm((prev) => ({ ...prev, subject: event.target.value }))}
                placeholder="e.g., Refund status for cancelled visit"
                aria-invalid={Boolean(errors.subject)}
                maxLength={120}
              />
            </FormField>

            <FormField id="ticket-message" label="Message" error={errors.message} required>
              <textarea
                id="ticket-message"
                rows={5}
                value={form.message}
                onChange={(event) => setForm((prev) => ({ ...prev, message: event.target.value }))}
                placeholder="Describe how we can help..."
                aria-invalid={Boolean(errors.message)}
                maxLength={5000}
                className="w-full rounded-md border border-outline bg-surface px-3 py-2 font-sans text-body-sm text-foreground placeholder:text-secondary-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-invalid:border-error"
              />
            </FormField>

            <button
              type="submit"
              disabled={createMutation.isPending}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-deep-teal px-6 py-2.5 font-sans text-label-lg text-on-primary transition-colors hover:bg-primary disabled:cursor-not-allowed disabled:opacity-70"
            >
              {createMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Submitting…</span>
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" aria-hidden="true" />
                  <span>Submit Ticket</span>
                </>
              )}
            </button>
          </form>
        </section>

        <aside className="flex flex-col gap-4 rounded-xl border border-outline bg-surface p-5 lg:col-span-5 lg:p-6">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-soft-mint text-deep-teal">
            <LifeBuoy className="h-5 w-5" aria-hidden="true" />
          </span>
          <h2 className="font-display text-title-lg text-on-surface">How support works</h2>
          <ul className="flex flex-col gap-2 font-sans text-body-sm text-on-surface-variant">
            <li>• Every ticket receives a unique reference number for tracking.</li>
            <li>• The ProCare team reviews tickets in the order they are received.</li>
            <li>• Do not include passwords, card numbers, or mobile banking PINs in your message.</li>
            <li>• For medical emergencies, contact local emergency services immediately.</li>
          </ul>
          <p className="border-t border-outline pt-3 font-sans text-body-sm text-on-surface-variant">
            Ticket history and replies are not yet available in the patient portal. Keep your
            reference number for follow-up.
          </p>
        </aside>
      </div>
    </div>
  );
}
