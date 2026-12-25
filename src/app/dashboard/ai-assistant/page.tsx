"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useMutation } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowRight,
  Loader2,
  Send,
  ShieldAlert,
  Sparkles,
} from "lucide-react";

import { ApiError, getApiErrorMessage } from "@/lib/api/client";
import { aiApi, type AiTriageResponse } from "@/lib/api/patient";
import { formatLocalDate, formatSlotTime } from "@/lib/booking";
import { formatCurrency } from "@/lib/utils";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  response?: AiTriageResponse;
}

const SUGGESTED_PROMPTS = [
  "I have had a mild headache for two days",
  "Which specialist should I see for skin rash?",
  "I have fever and sore throat since yesterday",
] as const;

const EMERGENCY_NUMBER = "999";

function AssistantResponseCard({ response }: { response: AiTriageResponse }) {
  return (
    <div className="flex flex-col gap-3">
      <p className="font-sans text-body-md text-on-surface">{response.summary}</p>

      {response.emergency ? (
        <div className="flex items-start gap-2 rounded-lg border border-error/40 bg-error/10 p-3">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-error" aria-hidden="true" />
          <span className="font-sans text-body-sm text-on-surface">
            Possible emergency signs detected. Call{" "}
            <strong className="tabular-nums">{EMERGENCY_NUMBER}</strong> or go to the nearest
            emergency department immediately. Do not wait for an online booking.
          </span>
        </div>
      ) : null}

      {response.clarificationQuestion ? (
        <div className="rounded-lg border border-outline bg-surface p-3">
          <span className="font-sans text-label-md text-on-surface-variant">
            Clarifying question
          </span>
          <p className="font-sans text-body-sm text-on-surface">
            {response.clarificationQuestion}
          </p>
        </div>
      ) : null}

      {response.suggestedDepartment ? (
        <div className="rounded-lg border border-mint-accent bg-soft-mint p-3">
          <span className="font-sans text-label-md text-deep-teal">Suggested department</span>
          <p className="font-display text-title-md text-on-surface">
            {response.suggestedDepartment.name}
          </p>
          <p className="font-sans text-body-sm text-on-surface-variant">
            {response.suggestedDepartment.reason}
          </p>
        </div>
      ) : (
        <p className="font-sans text-body-sm text-on-surface-variant">
          {response.departmentReason}
        </p>
      )}

      {response.nextSteps.length > 0 ? (
        <ul className="flex list-disc flex-col gap-1 pl-5 font-sans text-body-sm text-on-surface-variant">
          {response.nextSteps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ul>
      ) : null}

      {response.specialists.length > 0 ? (
        <div className="flex flex-col gap-2">
          <span className="font-sans text-label-md text-on-surface-variant">
            Verified specialists
          </span>
          {response.specialists.map((specialist) => (
            <div
              key={specialist.id}
              className="flex flex-col gap-1 rounded-lg border border-outline bg-surface p-3"
            >
              <span className="font-display text-title-md text-on-surface">
                {specialist.name}
              </span>
              <span className="font-sans text-body-sm text-on-surface-variant">
                {specialist.specialty} • {specialist.clinic}, {specialist.city} •{" "}
                {formatCurrency(specialist.consultationFee)}
              </span>
              {specialist.availableSlots.length > 0 ? (
                <span className="font-sans text-label-md tabular-nums text-deep-teal">
                  Next: {formatLocalDate(specialist.availableSlots[0].localDate)} •{" "}
                  {formatSlotTime(specialist.availableSlots[0].start)}
                </span>
              ) : null}
              <Link
                href={`/doctors/${specialist.id}/book`}
                className="mt-1 inline-flex w-fit items-center gap-1 font-sans text-label-md text-deep-teal hover:underline"
              >
                <span>Book appointment</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          ))}
        </div>
      ) : null}

      {response.manualSpecialistSearch.available ? (
        <Link
          href="/doctors"
          className="inline-flex w-fit items-center gap-1 font-sans text-label-md text-deep-teal hover:underline"
        >
          <span>Search specialists manually</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      ) : null}

      <p className="border-t border-outline pt-2 font-sans text-label-sm text-on-surface-variant">
        {response.disclaimer}
      </p>
    </div>
  );
}

export default function PatientAiAssistantPage() {
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastPrompt, setLastPrompt] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const triageMutation = useMutation({
    mutationFn: (symptoms: string) => aiApi.triage(symptoms),
    onSuccess: (result, symptoms) => {
      setErrorMessage(null);
      setMessages((prev) => [
        ...prev,
        {
          id: `assistant-${Date.now()}`,
          role: "assistant",
          text: result.data.summary,
          response: result.data,
        },
      ]);
      setLastPrompt(null);
      void symptoms;
      requestAnimationFrame(() => messagesEndRef.current?.scrollIntoView({ behavior: "smooth" }));
    },
    onError: (error) => {
      if (error instanceof ApiError && error.status === 400) {
        setErrorMessage(
          error.message ||
            "Please remove personal identifiers (email, phone, ID) and describe symptoms only.",
        );
        return;
      }
      if (error instanceof ApiError && error.status === 429) {
        setErrorMessage(
          "Daily AI guidance limit reached. Please use manual specialist search.",
        );
        return;
      }
      if (error instanceof ApiError && error.status === 503) {
        setErrorMessage(
          "AI guidance is temporarily unavailable. Please try again later or search specialists manually.",
        );
        return;
      }
      setErrorMessage(getApiErrorMessage(error));
    },
  });

  const sendMessage = (rawText: string) => {
    const text = rawText.trim();
    if (text.length < 5) {
      setErrorMessage("Please describe your concern in at least 5 characters.");
      return;
    }
    if (triageMutation.isPending) return;
    setErrorMessage(null);
    setLastPrompt(text);
    setMessages((prev) => [
      ...prev,
      { id: `user-${Date.now()}`, role: "user", text },
    ]);
    setInput("");
    triageMutation.mutate(text);
    requestAnimationFrame(() => messagesEndRef.current?.scrollIntoView({ behavior: "smooth" }));
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    sendMessage(input);
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Safety notice */}
      <section className="flex items-start gap-3 rounded-xl border border-mint-accent bg-soft-mint p-4">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-deep-teal text-on-primary">
          <ShieldAlert className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="flex flex-col gap-0.5">
          <h1 className="font-display text-title-md text-deep-teal">
            Medical Safety &amp; Scope Notice
          </h1>
          <p className="font-sans text-body-sm text-on-surface">
            ProCare AI Assistant provides general health navigation and booking guidance only. It{" "}
            <strong>cannot diagnose conditions, prescribe medication, or replace a licensed doctor</strong>.
            For medical emergencies in Bangladesh, call{" "}
            <strong className="tabular-nums">{EMERGENCY_NUMBER}</strong> or visit the nearest
            emergency department immediately.
          </p>
        </div>
      </section>

      {/* Chat workspace */}
      <section className="flex flex-col overflow-hidden rounded-2xl border border-outline bg-surface">
        {/* Suggested prompts */}
        <div className="flex flex-wrap items-center gap-2 border-b border-outline bg-background px-4 py-3 lg:px-6">
          <span className="font-sans text-label-md text-on-surface-variant">Suggested:</span>
          {SUGGESTED_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => setInput(prompt)}
              className="rounded-full border border-outline bg-surface px-3 py-1.5 font-sans text-label-md text-on-surface transition-colors hover:border-primary"
            >
              {prompt}
            </button>
          ))}
        </div>

        {/* Messages */}
        <div className="flex min-h-[320px] flex-1 flex-col gap-4 p-4 lg:p-6">
          <div className="flex max-w-2xl items-start gap-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-deep-teal text-on-primary">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="flex flex-col gap-1 rounded-2xl rounded-tl-sm border border-outline bg-background p-4">
              <span className="font-sans text-label-md text-deep-teal">ProCare Assistant</span>
              <p className="font-sans text-body-md text-on-surface">
                Describe your symptoms in general terms (no personal identifiers). I can suggest a
                department and show verified specialists with current availability. I cannot
                diagnose or prescribe.
              </p>
            </div>
          </div>

          {messages.map((message) =>
            message.role === "user" ? (
              <div key={message.id} className="flex items-start justify-end gap-2">
                <div className="max-w-xl rounded-2xl rounded-tr-sm bg-deep-teal p-4 text-on-primary">
                  <p className="whitespace-pre-wrap font-sans text-body-md">{message.text}</p>
                </div>
              </div>
            ) : (
              <div key={message.id} className="flex max-w-2xl items-start gap-2">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-deep-teal text-on-primary">
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="flex min-w-0 flex-col gap-2 rounded-2xl rounded-tl-sm border border-outline bg-background p-4">
                  <span className="font-sans text-label-md text-deep-teal">ProCare Assistant</span>
                  {message.response ? (
                    <AssistantResponseCard response={message.response} />
                  ) : (
                    <p className="font-sans text-body-md text-on-surface">{message.text}</p>
                  )}
                </div>
              </div>
            ),
          )}

          {triageMutation.isPending ? (
            <div className="flex max-w-md items-start gap-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-deep-teal text-on-primary">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="flex items-center gap-2 rounded-2xl border border-outline bg-background px-4 py-3">
                <Loader2 className="h-4 w-4 animate-spin text-deep-teal" aria-hidden="true" />
                <span className="font-sans text-body-sm text-on-surface-variant">
                  Reviewing your concern…
                </span>
              </div>
            </div>
          ) : null}

          {errorMessage ? (
            <div
              role="alert"
              className="flex flex-col items-start justify-between gap-3 rounded-xl border border-error/40 bg-surface p-4 sm:flex-row sm:items-center"
            >
              <div className="flex items-center gap-2">
                <AlertCircle className="h-5 w-5 shrink-0 text-error" aria-hidden="true" />
                <span className="font-sans text-body-sm text-on-surface">{errorMessage}</span>
              </div>
              {lastPrompt ? (
                <button
                  type="button"
                  onClick={() => sendMessage(lastPrompt)}
                  disabled={triageMutation.isPending}
                  className="shrink-0 rounded-full bg-deep-teal px-4 py-1.5 font-sans text-label-md text-on-primary disabled:opacity-60"
                >
                  Retry
                </button>
              ) : null}
            </div>
          ) : null}

          <div ref={messagesEndRef} />
        </div>

        {/* Composer */}
        <form
          onSubmit={handleSubmit}
          className="flex items-center gap-2 border-t border-outline bg-surface p-3 lg:p-4"
        >
          <input
            type="text"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="Describe your symptoms (no personal identifiers)..."
            aria-label="Describe your symptoms"
            maxLength={1200}
            className="min-w-0 flex-1 rounded-full border border-outline bg-background px-4 py-2.5 font-sans text-body-md text-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
          />
          <button
            type="submit"
            disabled={triageMutation.isPending}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-deep-teal px-4 py-2.5 font-sans text-label-lg text-on-primary transition-colors hover:bg-primary disabled:cursor-not-allowed disabled:opacity-70"
          >
            <span className="hidden sm:inline">Send</span>
            <Send className="h-4 w-4" aria-hidden="true" />
          </button>
        </form>
      </section>
    </div>
  );
}
