"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { Loader2, Save } from "lucide-react";

import { FormField } from "@/components/ui/form-field";
import { getApiErrorMessage } from "@/lib/api/client";
import { storageManagementApi } from "@/lib/api/storage-management";

const MIB = 1024 * 1024;

/**
 * Storage policy — file size ও patient quota (bytes)।
 * Parent `key` দিয়ে remount করে, তাই server মান পরিবর্তন হলে field নিজে থেকেই
 * নতুন মান নেয় (effect-এ setState দরকার হয় না)।
 */
export function StoragePolicySettings({
  maxFileBytes,
  maxPatientBytes,
}: {
  maxFileBytes: number | null;
  maxPatientBytes: number | null;
}) {
  const queryClient = useQueryClient();
  const [fileMiB, setFileMiB] = useState(
    maxFileBytes ? String(Math.round(maxFileBytes / MIB)) : "",
  );
  const [patientMiB, setPatientMiB] = useState(
    maxPatientBytes ? String(Math.round(maxPatientBytes / MIB)) : "",
  );
  const [errors, setErrors] = useState<Record<string, string>>({});

  const mutation = useMutation({
    mutationFn: () => {
      const next: Record<string, string> = {};
      const fileValue = Number(fileMiB);
      const patientValue = Number(patientMiB);
      if (fileMiB && (!Number.isFinite(fileValue) || fileValue < 1 || fileValue > 200)) {
        next.fileMiB = "Enter a value between 1 and 200 MiB.";
      }
      if (patientMiB && (!Number.isFinite(patientValue) || patientValue < 1 || patientValue > 2048)) {
        next.patientMiB = "Enter a value between 1 and 2048 MiB.";
      }
      if (Object.keys(next).length > 0) {
        setErrors(next);
        throw new Error("validation");
      }
      setErrors({});
      return storageManagementApi.updatePolicy({
        maxFileBytes: fileMiB ? Math.round(fileValue * MIB) : undefined,
        maxPatientBytes: patientMiB ? Math.round(patientValue * MIB) : undefined,
      });
    },
    onSuccess: () => {
      toast.success("Storage policy updated.");
      void queryClient.invalidateQueries({ queryKey: ["admin-storage-overview"] });
    },
    onError: (error) => {
      if (error instanceof Error && error.message === "validation") return;
      toast.error(getApiErrorMessage(error));
    },
  });

  const dirty =
    fileMiB !== (maxFileBytes ? String(Math.round(maxFileBytes / MIB)) : "") ||
    patientMiB !== (maxPatientBytes ? String(Math.round(maxPatientBytes / MIB)) : "");

  return (
    <section className="flex flex-col gap-4 rounded-xl border border-outline bg-surface p-5 shadow-soft">
      <div className="flex flex-col gap-1">
        <h2 className="font-display text-title-lg text-on-surface">Storage Policies</h2>
        <p className="font-sans text-body-sm text-on-surface-variant">
          Upload limits enforced on the server for every medical document.
        </p>
      </div>

      {/* বর্তমান কার্যকর মান — server থেকে আসা প্রকৃত মান */}
      <dl className="grid grid-cols-1 gap-3 rounded-lg border border-outline bg-background p-3 sm:grid-cols-2">
        <div className="flex flex-col gap-0.5">
          <dt className="font-sans text-label-md text-on-surface-variant">
            Effective max file size
          </dt>
          <dd className="font-sans text-body-sm tabular-nums text-on-surface">
            {maxFileBytes ? `${Math.round(maxFileBytes / MIB)} MiB` : "Server default (20 MiB)"}
          </dd>
        </div>
        <div className="flex flex-col gap-0.5">
          <dt className="font-sans text-label-md text-on-surface-variant">
            Effective max storage per patient
          </dt>
          <dd className="font-sans text-body-sm tabular-nums text-on-surface">
            {maxPatientBytes
              ? `${Math.round(maxPatientBytes / MIB)} MiB`
              : "Server default (200 MiB)"}
          </dd>
        </div>
      </dl>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField
          id="policy-max-file"
          label="Maximum file size"
          error={errors.fileMiB}
          hint="Allowed range 1–200 MiB. Default 20 MiB."
        >
          <div className="relative">
            <input
              id="policy-max-file"
              type="number"
              min={1}
              max={200}
              value={fileMiB}
              onChange={(event) => setFileMiB(event.target.value)}
              className="w-full rounded-md border border-outline bg-surface px-3 py-2 pr-12 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
            />
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-sans text-label-md text-on-surface-variant">
              MiB
            </span>
          </div>
        </FormField>

        <FormField
          id="policy-max-patient"
          label="Maximum storage per patient"
          error={errors.patientMiB}
          hint="Allowed range 1–2048 MiB. Default 200 MiB."
        >
          <div className="relative">
            <input
              id="policy-max-patient"
              type="number"
              min={1}
              max={2048}
              value={patientMiB}
              onChange={(event) => setPatientMiB(event.target.value)}
              className="w-full rounded-md border border-outline bg-surface px-3 py-2 pr-12 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
            />
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-sans text-label-md text-on-surface-variant">
              MiB
            </span>
          </div>
        </FormField>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => mutation.mutate()}
          disabled={mutation.isPending}
          className="inline-flex w-fit items-center gap-1.5 rounded-full bg-deep-teal px-4 py-2 font-sans text-label-md text-on-primary transition-colors hover:bg-primary disabled:opacity-60"
        >
          {mutation.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Save className="h-4 w-4" aria-hidden="true" />
          )}
          Save policy
        </button>
        {dirty ? (
          <span className="font-sans text-label-md text-warning">Unsaved changes</span>
        ) : null}
      </div>
    </section>
  );
}
