"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { Loader2, Video } from "lucide-react";

import { ApiError, getApiErrorMessage } from "@/lib/api/client";
import { consultationsApi } from "@/lib/api/patient";

/**
 * Online consultation join action।
 * Backend server-issued roomUrl + meeting token দেয়; token query param হিসেবে যোগ করি।
 * কোনো URL/token কখনো fabricate করা হয় না — ব্যর্থ হলে স্পষ্ট error দেখাই।
 */
export function JoinConsultationButton({
  appointmentId,
  className,
}: {
  appointmentId: string;
  className?: string;
}) {
  const [error, setError] = useState<string | null>(null);

  const joinMutation = useMutation({
    mutationFn: () => consultationsApi.joinMeeting(appointmentId),
    onSuccess: (result) => {
      const access = result.data;
      const url = new URL(access.roomUrl);
      url.searchParams.set("t", access.token);
      window.location.assign(url.toString());
    },
    onError: (error) => {
      if (error instanceof ApiError && error.status === 503) {
        setError("Video meetings are temporarily unavailable. Please retry shortly.");
        return;
      }
      if (error instanceof ApiError && error.status === 409) {
        setError(
          error.message ||
            "The meeting is not ready yet. The doctor must start the meeting first.",
        );
        return;
      }
      setError(getApiErrorMessage(error));
      toast.error(getApiErrorMessage(error));
    },
  });

  return (
    <div className="flex flex-col gap-1">
      <button
        type="button"
        onClick={() => {
          setError(null);
          if (joinMutation.isPending) return;
          joinMutation.mutate();
        }}
        disabled={joinMutation.isPending}
        className={
          className ??
          "inline-flex items-center justify-center gap-2 rounded-full bg-deep-teal px-5 py-2 font-sans text-label-lg text-on-primary transition-colors hover:bg-primary disabled:cursor-not-allowed disabled:opacity-70"
        }
      >
        {joinMutation.isPending ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : (
          <Video className="h-4 w-4" aria-hidden="true" />
        )}
        <span>{joinMutation.isPending ? "Preparing meeting…" : "Join Consultation"}</span>
      </button>
      {error ? (
        <p role="alert" className="font-sans text-body-sm text-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}
