"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation } from "@tanstack/react-query";
import { toast } from "react-toastify";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Send,
} from "lucide-react";

import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { getApiErrorMessage } from "@/lib/api/client";
import { supportApi } from "@/lib/api/patient";

interface ContactFormState {
  name: string;
  email: string;
  subject: string;
  message: string;
}

interface ContactFormErrors {
  name?: string;
  email?: string;
  subject?: string;
  message?: string;
}

const EMPTY_FORM: ContactFormState = { name: "", email: "", subject: "", message: "" };

/** Support hotline — synthetic demo number, clearly labelled. */
const SUPPORT_HOTLINE = "+880 1700-000000";
const EMERGENCY_HOTLINE = "999";

function validate(form: ContactFormState): ContactFormErrors {
  const errors: ContactFormErrors = {};
  if (form.name.trim().length < 2) errors.name = "Please enter your full name.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
    errors.email = "Enter a valid email address.";
  }
  if (form.subject.trim().length < 3) errors.subject = "Subject must be at least 3 characters.";
  if (form.message.trim().length < 10) {
    errors.message = "Message must be at least 10 characters.";
  }
  return errors;
}

export default function ContactPage() {
  const [form, setForm] = useState<ContactFormState>(EMPTY_FORM);
  const [errors, setErrors] = useState<ContactFormErrors>({});
  const [ticketReference, setTicketReference] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () => {
      // Idempotency key — একই submission দুবার গেলে একই ticket ফেরত আসে।
      const idempotencyKey =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
      return supportApi.create(
        {
          name: form.name.trim(),
          email: form.email.trim(),
          subject: form.subject.trim(),
          message: form.message.trim(),
        },
        idempotencyKey,
      );
    },
    onSuccess: (response) => {
      setTicketReference(response.data.ticketReference);
      setForm(EMPTY_FORM);
      setErrors({});
      toast.success("Your message has been submitted.");
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  });

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (mutation.isPending) return;
    const next = validate(form);
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    mutation.mutate();
  };

  return (
    <div className="flex flex-col">
      {/* Hero */}
      <section className="border-b border-outline bg-surface py-14 md:py-section-lg">
        <div className="mx-auto max-w-7xl px-4 md:px-6">
          <div className="flex flex-col gap-3">
            <span className="inline-flex w-fit items-center gap-2 rounded-full border border-mint-accent bg-soft-mint px-3 py-1 font-sans text-label-md text-deep-teal">
              <Mail className="h-3.5 w-3.5" aria-hidden="true" />
              Contact ProCare
            </span>
            <h1 className="max-w-3xl text-balance font-display text-headline-lg-mobile text-on-surface md:text-headline-lg">
              We are here to help.
            </h1>
            <p className="max-w-2xl font-sans text-body-lg text-on-surface-variant">
              Send us a message and we will create a support ticket with a reference number you can
              track from your dashboard.
            </p>
          </div>
        </div>
      </section>

      <section className="bg-background py-14 md:py-section-lg">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-4 lg:grid-cols-12 md:px-6">
          {/* Contact form */}
          <div className="lg:col-span-7">
            <div className="flex flex-col gap-4 rounded-xl border border-outline bg-surface p-6 shadow-soft">
              <div className="flex flex-col gap-1">
                <h2 className="font-display text-title-lg text-on-surface">Send a message</h2>
                <p className="font-sans text-body-sm text-on-surface-variant">
                  All fields are required. We reply to the email address you provide.
                </p>
              </div>

              {ticketReference ? (
                <div
                  role="status"
                  className="flex items-start gap-3 rounded-xl border border-mint-accent bg-soft-mint p-4"
                >
                  <CheckCircle2
                    className="mt-0.5 h-5 w-5 shrink-0 text-deep-teal"
                    aria-hidden="true"
                  />
                  <div className="flex flex-col gap-1">
                    <span className="font-sans text-label-lg text-on-surface">
                      Ticket created successfully
                    </span>
                    <span className="font-sans text-body-sm text-on-surface-variant">
                      Your reference number is{" "}
                      <span className="font-semibold text-deep-teal">{ticketReference}</span>.
                      Keep it for follow-up.
                    </span>
                    <Link
                      href="/dashboard/support"
                      className="mt-1 w-fit font-sans text-label-md text-deep-teal hover:underline"
                    >
                      View your support tickets
                    </Link>
                  </div>
                </div>
              ) : null}

              <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <FormField id="contact-name" label="Full name" required error={errors.name}>
                    <Input
                      id="contact-name"
                      value={form.name}
                      onChange={(event) =>
                        setForm((prev) => ({ ...prev, name: event.target.value }))
                      }
                      aria-invalid={Boolean(errors.name)}
                      maxLength={100}
                      autoComplete="name"
                    />
                  </FormField>

                  <FormField id="contact-email" label="Email address" required error={errors.email}>
                    <Input
                      id="contact-email"
                      type="email"
                      value={form.email}
                      onChange={(event) =>
                        setForm((prev) => ({ ...prev, email: event.target.value }))
                      }
                      aria-invalid={Boolean(errors.email)}
                      maxLength={254}
                      autoComplete="email"
                    />
                  </FormField>
                </div>

                <FormField id="contact-subject" label="Subject" required error={errors.subject}>
                  <Input
                    id="contact-subject"
                    value={form.subject}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, subject: event.target.value }))
                    }
                    aria-invalid={Boolean(errors.subject)}
                    maxLength={120}
                  />
                </FormField>

                <FormField id="contact-message" label="Message" required error={errors.message}>
                  <textarea
                    id="contact-message"
                    value={form.message}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, message: event.target.value }))
                    }
                    aria-invalid={Boolean(errors.message)}
                    maxLength={5000}
                    rows={6}
                    className="w-full rounded-md border border-outline bg-surface px-3 py-2 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </FormField>

                <button
                  type="submit"
                  disabled={mutation.isPending}
                  className="inline-flex w-fit items-center gap-2 rounded-full bg-deep-teal px-6 py-2.5 font-sans text-label-lg text-on-primary transition-colors hover:bg-primary disabled:opacity-60"
                >
                  {mutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Send className="h-4 w-4" aria-hidden="true" />
                  )}
                  {mutation.isPending ? "Submitting…" : "Submit message"}
                </button>
              </form>
            </div>
          </div>

          {/* Contact details */}
          <div className="flex flex-col gap-4 lg:col-span-5">
            <div className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-6 shadow-soft">
              <h2 className="font-display text-title-lg text-on-surface">Support hotlines</h2>

              <div className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-outline bg-background text-deep-teal">
                  <Phone className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="flex flex-col gap-0.5">
                  <span className="font-sans text-label-md text-on-surface-variant">
                    Support hotline
                  </span>
                  <a
                    href={`tel:${SUPPORT_HOTLINE.replace(/\s/g, "")}`}
                    className="font-sans text-body-md text-on-surface hover:text-deep-teal"
                  >
                    {SUPPORT_HOTLINE}
                  </a>
                  <span className="font-sans text-body-sm text-on-surface-variant">
                    Demo number · Sat–Thu, 9:00–18:00 (Asia/Dhaka)
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-error/30 bg-error/10 text-error">
                  <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="flex flex-col gap-0.5">
                  <span className="font-sans text-label-md text-on-surface-variant">
                    Emergency helpline
                  </span>
                  <a
                    href={`tel:${EMERGENCY_HOTLINE}`}
                    className="font-sans text-body-md font-semibold text-error hover:underline"
                  >
                    {EMERGENCY_HOTLINE}
                  </a>
                  <span className="font-sans text-body-sm text-on-surface-variant">
                    For life-threatening emergencies, call the national emergency service
                    immediately. Do not wait for an online reply.
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-outline bg-background text-deep-teal">
                  <Clock className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="flex flex-col gap-0.5">
                  <span className="font-sans text-label-md text-on-surface-variant">
                    Response time
                  </span>
                  <span className="font-sans text-body-md text-on-surface">
                    Within one business day
                  </span>
                </div>
              </div>
            </div>

            {/* Interactive map */}
            <div className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-6 shadow-soft">
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-deep-teal" aria-hidden="true" />
                <h2 className="font-display text-title-lg text-on-surface">Find us</h2>
              </div>
              <div className="overflow-hidden rounded-lg border border-outline">
                <iframe
                  title="ProCare office location map"
                  src="https://www.openstreetmap.org/export/embed.html?bbox=90.36%2C23.72%2C90.44%2C23.80&layer=mapnik"
                  className="h-56 w-full"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
              </div>
              <p className="font-sans text-body-sm text-on-surface-variant">
                ProCare Demo Office · Dhaka, Bangladesh. Map data © OpenStreetMap contributors.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
