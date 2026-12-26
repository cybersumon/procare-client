"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { Check, Loader2, X, Zap } from "lucide-react";

import { getApiErrorMessage } from "@/lib/api/client";
import { instantConsultationsApi } from "@/lib/api/instant-consultations";
import { formatCurrency } from "@/lib/utils";

/**
 * Doctor dashboard widget — instant consultation চালু/বন্ধ, capacity ও incoming request।
 * কেবল approved + verified doctor চালু করতে পারেন (server-enforced)।
 */
export function InstantConsultationPanel() {
  const queryClient = useQueryClient();

  const settingsQuery = useQuery({
    queryKey: ["instant-settings", "me"],
    queryFn: () => instantConsultationsApi.mySettings(),
    retry: false,
  });

  const incomingQuery = useQuery({
    queryKey: ["instant-requests", "incoming"],
    queryFn: () => instantConsultationsApi.incoming(),
    refetchInterval: 5_000,
    retry: false,
  });

  const settingsMutation = useMutation({
    mutationFn: (body: { enabled: boolean; capacity?: number }) =>
      instantConsultationsApi.updateSettings(body),
    onSuccess: (result) => {
      toast.success(
        result.data.enabled
          ? "Instant consultation enabled."
          : "Instant consultation disabled.",
      );
      void queryClient.invalidateQueries({ queryKey: ["instant-settings", "me"] });
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  });

  const decisionMutation = useMutation({
    mutationFn: ({ id, action }: { id: string; action: "accept" | "reject" }) =>
      instantConsultationsApi.decide(id, { action }),
    onSuccess: (_result, variables) => {
      toast.success(variables.action === "accept" ? "Request accepted." : "Request declined.");
      void queryClient.invalidateQueries({ queryKey: ["instant-requests", "incoming"] });
      void queryClient.invalidateQueries({ queryKey: ["instant-settings", "me"] });
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error));
      void queryClient.invalidateQueries({ queryKey: ["instant-requests", "incoming"] });
    },
  });

  const settings = settingsQuery.data?.data;
  const incoming = incomingQuery.data?.data ?? [];

  if (settingsQuery.isLoading) {
    return (
      <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-5">
        <h2 className="font-display text-title-lg text-on-surface">Instant Consultation</h2>
        <div className="flex items-center gap-2 font-sans text-body-sm text-on-surface-variant">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          Loading…
        </div>
      </section>
    );
  }

  if (settingsQuery.isError || !settings) {
    return (
      <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-5">
        <h2 className="font-display text-title-lg text-on-surface">Instant Consultation</h2>
        <p className="font-sans text-body-sm text-on-surface-variant">
          {settingsQuery.isError
            ? getApiErrorMessage(settingsQuery.error)
            : "Instant consultation settings are unavailable."}
        </p>
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-display text-title-lg text-on-surface">
          <Zap className="h-4 w-4 text-primary" aria-hidden="true" />
          Instant Consultation
        </h2>
        <span
          className={`rounded-full border px-2.5 py-0.5 font-sans text-label-md ${
            settings.accepting
              ? "border-mint-accent bg-soft-mint text-deep-teal"
              : "border-outline bg-background text-on-surface-variant"
          }`}
        >
          {settings.accepting ? "Accepting" : settings.enabled ? "At capacity" : "Off"}
        </span>
      </div>

      {!settings.eligible ? (
        <p className="font-sans text-body-sm text-on-surface-variant">
          Instant consultation is available to approved, verified doctors only.
        </p>
      ) : (
        <>
          <div className="flex items-center justify-between gap-2 rounded-lg bg-background p-3">
            <span className="font-sans text-body-sm text-on-surface-variant">
              Active accepted requests
            </span>
            <span className="font-display text-title-md tabular-nums text-on-surface">
              {settings.activeAccepted} / {settings.capacity}
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() =>
                settingsMutation.mutate({
                  enabled: !settings.enabled,
                  capacity: settings.capacity,
                })
              }
              disabled={settingsMutation.isPending}
              className={`flex-1 rounded-full px-4 py-2.5 font-sans text-label-lg transition-colors disabled:opacity-60 ${
                settings.enabled
                  ? "border border-outline bg-surface text-on-surface hover:bg-surface-container"
                  : "bg-deep-teal text-on-primary hover:bg-primary"
              }`}
            >
              {settingsMutation.isPending
                ? "Saving…"
                : settings.enabled
                  ? "Turn off"
                  : "Turn on"}
            </button>
          </div>

          <label className="flex items-center justify-between gap-2">
            <span className="font-sans text-body-sm text-on-surface-variant">
              Capacity (concurrent)
            </span>
            <select
              value={settings.capacity}
              onChange={(event) =>
                settingsMutation.mutate({
                  enabled: settings.enabled,
                  capacity: Number(event.target.value),
                })
              }
              disabled={settingsMutation.isPending}
              className="rounded-md border border-outline bg-background px-3 py-1.5 font-sans text-label-md text-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
            >
              {[1, 2, 3, 4, 5].map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>

          <div className="flex flex-col gap-2 border-t border-outline pt-3">
            <span className="font-sans text-label-md text-on-surface-variant">
              Incoming requests ({incoming.length})
            </span>
            {incomingQuery.isLoading ? (
              <span className="font-sans text-body-sm text-on-surface-variant">Loading…</span>
            ) : incomingQuery.isError ? (
              <span className="font-sans text-body-sm text-on-surface-variant">
                {getApiErrorMessage(incomingQuery.error)}
              </span>
            ) : incoming.length === 0 ? (
              <span className="font-sans text-body-sm text-on-surface-variant">
                No incoming instant requests right now.
              </span>
            ) : (
              <ul className="flex flex-col gap-2">
                {incoming.map((request) => (
                  <li
                    key={request.id}
                    className="flex flex-col gap-2 rounded-lg border border-outline bg-background p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-sans text-label-lg text-on-surface">
                        {request.patientName ?? "Patient"}
                      </span>
                      <span className="font-sans text-label-md tabular-nums text-deep-teal">
                        {formatCurrency(request.fee)}
                      </span>
                    </div>
                    <span className="font-sans text-body-sm text-on-surface-variant">
                      {request.reason}
                    </span>
                    {request.status === "pending" ? (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            decisionMutation.mutate({ id: request.id, action: "accept" })
                          }
                          disabled={decisionMutation.isPending}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-deep-teal px-4 py-2 font-sans text-label-md text-on-primary transition-colors hover:bg-primary disabled:opacity-60"
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          Accept
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            decisionMutation.mutate({ id: request.id, action: "reject" })
                          }
                          disabled={decisionMutation.isPending}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-outline px-4 py-2 font-sans text-label-md text-on-surface transition-colors hover:bg-surface-container disabled:opacity-60"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                          Decline
                        </button>
                      </div>
                    ) : (
                      <span className="font-sans text-label-md text-deep-teal">
                        Accepted — awaiting consultation start
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </section>
  );
}
