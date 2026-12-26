"use client";

import { useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  ShieldCheck,
} from "lucide-react";

import { ConnectionTestResult } from "@/components/admin/storage/connection-test-result";
import { StorageProviderIcon } from "@/components/admin/storage/storage-provider-icon";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FormField } from "@/components/ui/form-field";
import { getApiErrorMessage } from "@/lib/api/client";
import {
  providerDescription,
  providerDisplayName,
  storageManagementApi,
  type ConnectionTestResult as ConnectionTestResultData,
  type StorageConfig,
  type StorageConfigInput,
  type StorageProviderKind,
} from "@/lib/api/storage-management";
import { cn } from "@/lib/utils";

/** Wizard-এর চারটি ধাপ — desktop-এ vertical stepper, mobile-এ compact horizontal। */
const STEPS = [
  {
    label: "Select Provider",
    description: "Choose where private medical documents are stored.",
  },
  {
    label: "Configure Credentials",
    description: "Enter bucket, region and encrypted access credentials.",
  },
  {
    label: "Test Connection",
    description: "Verify write, read, integrity and cleanup with a synthetic object.",
  },
  {
    label: "Review & Save",
    description: "Confirm the configuration and set it as default if needed.",
  },
] as const;

/** সব input-এ একই focus ring ও border — visual consistency। */
const INPUT_CLASS =
  "w-full rounded-md border border-outline bg-surface px-3 py-2 font-sans text-body-sm text-on-surface placeholder:text-secondary-text focus:outline-none focus:ring-2 focus:ring-primary";

interface WizardState {
  provider: StorageProviderKind;
  label: string;
  localDir: string;
  bucket: string;
  region: string;
  endpoint: string;
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  forcePathStyle: boolean;
  sse: string;
  kmsKeyId: string;
  isDefault: boolean;
}

const EMPTY_STATE: WizardState = {
  provider: "s3",
  label: "",
  localDir: "",
  bucket: "",
  region: "",
  endpoint: "",
  accountId: "",
  accessKeyId: "",
  secretAccessKey: "",
  forcePathStyle: false,
  sse: "AES256",
  kmsKeyId: "",
  isDefault: false,
};

function stateFromConfig(config: StorageConfig): WizardState {
  return {
    provider: config.provider,
    label: config.label,
    localDir: config.localDir ?? "",
    bucket: config.bucket ?? "",
    region: config.region ?? "",
    endpoint: config.endpoint ?? "",
    accountId: config.accountId ?? "",
    accessKeyId: "",
    secretAccessKey: "",
    forcePathStyle: config.forcePathStyle,
    sse: config.sse ?? "AES256",
    kmsKeyId: config.kmsKeyId ?? "",
    isDefault: config.isDefault,
  };
}

/** Multi-step provider configuration wizard — create ও edit উভয়ের জন্য। */
export function ProviderConfigurationWizard({
  open,
  onOpenChange,
  editingConfig,
  presetProvider = null,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingConfig: StorageConfig | null;
  /** Catalog card থেকে খোলা হলে সেই provider আগে থেকেই নির্বাচিত থাকে। */
  presetProvider?: StorageProviderKind | null;
}) {
  const queryClient = useQueryClient();
  const isEdit = Boolean(editingConfig);

  const [step, setStep] = useState(0);
  const [state, setState] = useState<WizardState>(() => {
    if (editingConfig) return stateFromConfig(editingConfig);
    if (presetProvider) {
      return { ...EMPTY_STATE, provider: presetProvider, label: providerDisplayName(presetProvider) };
    }
    return EMPTY_STATE;
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showSecret, setShowSecret] = useState(false);
  const [showAccessKey, setShowAccessKey] = useState(false);
  const [testResult, setTestResult] = useState<ConnectionTestResultData | null>(null);
  const [confirmClose, setConfirmClose] = useState(false);

  const dirty = useMemo(() => {
    if (!open) return false;
    const baseline = editingConfig ? stateFromConfig(editingConfig) : EMPTY_STATE;
    return JSON.stringify(state) !== JSON.stringify(baseline);
  }, [open, state, editingConfig]);

  const update = (patch: Partial<WizardState>) => {
    setState((current) => ({ ...current, ...patch }));
    setErrors({});
  };

  const validateStep = (target: number): boolean => {
    const next: Record<string, string> = {};
    if (target === 1) {
      if (!state.label.trim()) next.label = "A label is required.";
      if (state.provider === "local") {
        if (!state.localDir.trim()) next.localDir = "A private directory path is required.";
      } else if (state.provider === "s3") {
        if (!state.bucket.trim()) next.bucket = "Bucket name is required.";
        if (!state.region.trim()) next.region = "AWS region is required.";
        if (!isEdit) {
          if (!state.accessKeyId.trim()) next.accessKeyId = "Access key ID is required.";
          if (!state.secretAccessKey.trim()) next.secretAccessKey = "Secret access key is required.";
        }
      } else {
        if (!/^[a-f0-9]{32}$/i.test(state.accountId.trim())) {
          next.accountId = "Account ID must be a 32-character hexadecimal string.";
        }
        if (!state.bucket.trim()) next.bucket = "Bucket name is required.";
        if (!isEdit) {
          if (!state.accessKeyId.trim()) next.accessKeyId = "Access key ID is required.";
          if (!state.secretAccessKey.trim()) next.secretAccessKey = "Secret access key is required.";
        }
      }
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const buildPayload = (): StorageConfigInput => {
    const base: StorageConfigInput = {
      provider: state.provider,
      label: state.label.trim(),
      enabled: true,
      isDefault: state.isDefault,
    };
    if (state.provider === "local") {
      return { ...base, localDir: state.localDir.trim() };
    }
    if (state.provider === "r2") {
      return {
        ...base,
        accountId: state.accountId.trim().toLowerCase(),
        bucket: state.bucket.trim(),
        endpoint: state.endpoint.trim() || undefined,
        accessKeyId: state.accessKeyId.trim() || undefined,
        secretAccessKey: state.secretAccessKey.trim() || undefined,
        sse: state.sse === "AES256" ? "AES256" : undefined,
      };
    }
    return {
      ...base,
      bucket: state.bucket.trim(),
      region: state.region.trim(),
      endpoint: state.endpoint.trim() || undefined,
      accessKeyId: state.accessKeyId.trim() || undefined,
      secretAccessKey: state.secretAccessKey.trim() || undefined,
      forcePathStyle: state.forcePathStyle,
      sse: state.sse as "AES256" | "aws:kms",
      kmsKeyId: state.kmsKeyId.trim() || undefined,
    };
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = buildPayload();
      if (editingConfig) {
        return storageManagementApi.updateConfig(editingConfig.id, payload);
      }
      return storageManagementApi.createConfig(payload);
    },
    onSuccess: () => {
      toast.success(isEdit ? "Storage configuration updated." : "Storage provider configured.");
      void queryClient.invalidateQueries({ queryKey: ["admin-storage-overview"] });
      onOpenChange(false);
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  });

  const testMutation = useMutation({
    mutationFn: async () => {
      if (editingConfig) {
        return storageManagementApi.testConnection(editingConfig.id);
      }
      // নতুন configuration — আগে save করে তারপর test করি।
      const created = await storageManagementApi.createConfig(buildPayload());
      return storageManagementApi.testConnection(created.data.id);
    },
    onSuccess: (response) => {
      setTestResult(response.data);
      if (response.data.ok) toast.success("Connection test passed.");
      else toast.error(response.data.message);
      void queryClient.invalidateQueries({ queryKey: ["admin-storage-overview"] });
    },
    onError: (error) => {
      const message = getApiErrorMessage(error);
      setTestResult({ ok: false, steps: [], durationMs: 0, message });
      toast.error(message);
    },
  });

  const handleNext = () => {
    if (step === 1 && !validateStep(1)) return;
    setStep((current) => Math.min(current + 1, STEPS.length - 1));
  };

  const handleBack = () => setStep((current) => Math.max(current - 1, 0));

  const requestClose = () => {
    if (dirty) {
      setConfirmClose(true);
      return;
    }
    onOpenChange(false);
  };

  const currentStep = STEPS[step];

  return (
    <>
      <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : requestClose())}>
        {/*
          Desktop: 880px পর্যন্ত প্রশস্ত, বাম দিকে vertical stepper, ডানে scrollable form,
          উপরে fixed header ও নিচে fixed footer।
          Mobile: full-screen sheet — header/footer সবসময় দৃশ্যমান, মাঝের অংশ scroll করে।
        */}
        <DialogContent
          className={cn(
            "flex h-dvh max-h-dvh w-full max-w-none flex-col gap-0 overflow-hidden rounded-none border-0 p-0",
            "max-md:inset-0 max-md:left-0 max-md:top-0 max-md:translate-x-0 max-md:translate-y-0",
            "md:h-auto md:max-h-[92vh] md:w-[calc(100%-2rem)] md:max-w-220 md:rounded-2xl md:border md:border-outline",
          )}
        >
          <DialogHeader className="mb-0 shrink-0 border-b border-outline px-5 py-4 pr-12 md:px-6 md:py-5">
            <DialogTitle className="text-title-lg">
              {isEdit ? "Manage storage configuration" : "Add storage provider"}
            </DialogTitle>
            <DialogDescription>
              Private storage only. Credentials are encrypted at rest and never returned to the
              browser.
            </DialogDescription>
          </DialogHeader>

          <div className="flex min-h-0 flex-1 flex-col md:flex-row">
            {/* Stepper — desktop-এ বাম পাশে vertical, mobile-এ উপরে compact horizontal */}
            <aside className="shrink-0 border-b border-outline bg-background px-5 py-3 md:w-60 md:border-b-0 md:border-r md:px-5 md:py-6">
              {/* Mobile: বর্তমান ধাপের বর্ণনাসহ compact indicator */}
              <div className="flex flex-col gap-2 md:hidden">
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-deep-teal font-sans text-label-md text-on-primary">
                    {step + 1}
                  </span>
                  <span className="font-sans text-label-lg text-on-surface">
                    {currentStep.label}
                  </span>
                  <span className="ml-auto font-sans text-label-md text-on-surface-variant">
                    Step {step + 1} of {STEPS.length}
                  </span>
                </div>
                <div className="flex items-center gap-1" aria-hidden="true">
                  {STEPS.map((item, index) => (
                    <span
                      key={item.label}
                      className={cn(
                        "h-1 flex-1 rounded-full",
                        index <= step ? "bg-deep-teal" : "bg-outline",
                      )}
                    />
                  ))}
                </div>
                <p className="font-sans text-body-sm text-on-surface-variant">
                  {currentStep.description}
                </p>
              </div>

              {/* Desktop: descriptive vertical stepper */}
              <ol className="hidden flex-col gap-1 md:flex" aria-label="Configuration steps">
                {STEPS.map((item, index) => {
                  const active = index === step;
                  const done = index < step;
                  return (
                    <li
                      key={item.label}
                      aria-current={active ? "step" : undefined}
                      className={cn(
                        "flex gap-3 rounded-xl px-3 py-2.5 transition-colors",
                        active ? "bg-surface shadow-soft" : "",
                      )}
                    >
                      <span
                        className={cn(
                          "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border font-sans text-label-md",
                          done
                            ? "border-deep-teal bg-deep-teal text-on-primary"
                            : active
                              ? "border-deep-teal text-deep-teal"
                              : "border-outline text-on-surface-variant",
                        )}
                      >
                        {done ? <Check className="h-3 w-3" aria-hidden="true" /> : index + 1}
                      </span>
                      <span className="flex min-w-0 flex-col gap-0.5">
                        <span
                          className={cn(
                            "font-sans text-label-lg",
                            active ? "text-on-surface" : "text-on-surface-variant",
                          )}
                        >
                          {item.label}
                        </span>
                        <span className="font-sans text-body-sm text-on-surface-variant">
                          {item.description}
                        </span>
                      </span>
                    </li>
                  );
                })}
              </ol>
            </aside>

            {/* Scrollable step content */}
            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 md:px-6 md:py-6">
              {/* Step 1 — Select provider */}
              {step === 0 ? (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {(["s3", "r2"] as const).map((provider) => {
                    const selected = state.provider === provider;
                    return (
                      <button
                        key={provider}
                        type="button"
                        onClick={() => update({ provider, label: providerDisplayName(provider) })}
                        aria-pressed={selected}
                        className={cn(
                          "flex flex-col gap-3 rounded-xl border p-4 text-left transition-all hover:shadow-elevated focus:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                          selected
                            ? "border-deep-teal bg-soft-mint ring-1 ring-deep-teal/20"
                            : "border-outline bg-surface",
                        )}
                      >
                        <div className="flex items-center justify-between">
                          <StorageProviderIcon provider={provider} size={44} />
                          {selected ? (
                            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-deep-teal text-on-primary">
                              <Check className="h-3 w-3" aria-hidden="true" />
                            </span>
                          ) : null}
                        </div>
                        <div className="flex flex-col gap-1">
                          <span className="font-display text-title-md text-on-surface">
                            {providerDisplayName(provider)}
                          </span>
                          <span className="font-sans text-body-sm text-on-surface-variant">
                            {providerDescription(provider)}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : null}

          {/* Step 2 — Configure credentials */}
          {step === 1 ? (
            <div className="flex flex-col gap-4">
              <FormField id="wizard-label" label="Configuration label" required error={errors.label}>
                <input
                  id="wizard-label"
                  type="text"
                  value={state.label}
                  maxLength={80}
                  onChange={(event) => update({ label: event.target.value })}
                  className={INPUT_CLASS}
                />
              </FormField>

              {state.provider === "local" ? (
                <FormField
                  id="wizard-local-dir"
                  label="Private directory path"
                  required
                  error={errors.localDir}
                  hint="Absolute path outside the web root on a persistent disk."
                >
                  <input
                    id="wizard-local-dir"
                    type="text"
                    value={state.localDir}
                    onChange={(event) => update({ localDir: event.target.value })}
                    className={INPUT_CLASS}
                  />
                </FormField>
              ) : null}

              {state.provider === "r2" ? (
                <FormField
                  id="wizard-account-id"
                  label="Account ID"
                  required
                  error={errors.accountId}
                  hint="32-character hexadecimal Cloudflare account ID."
                >
                  <input
                    id="wizard-account-id"
                    type="text"
                    value={state.accountId}
                    onChange={(event) => update({ accountId: event.target.value })}
                    className={INPUT_CLASS}
                  />
                </FormField>
              ) : null}

              {state.provider !== "local" ? (
                <>
                  <FormField id="wizard-bucket" label="Bucket name" required error={errors.bucket}>
                    <input
                      id="wizard-bucket"
                      type="text"
                      value={state.bucket}
                      onChange={(event) => update({ bucket: event.target.value })}
                      className={INPUT_CLASS}
                    />
                  </FormField>

                  {state.provider === "s3" ? (
                    <FormField id="wizard-region" label="AWS region" required error={errors.region}>
                      <input
                        id="wizard-region"
                        type="text"
                        value={state.region}
                        placeholder="ap-southeast-1"
                        onChange={(event) => update({ region: event.target.value })}
                        className={INPUT_CLASS}
                      />
                    </FormField>
                  ) : null}

                  <FormField
                    id="wizard-endpoint"
                    label={state.provider === "r2" ? "S3-compatible endpoint" : "Custom endpoint (optional)"}
                    hint={
                      state.provider === "r2"
                        ? "Derived from the account ID if left blank."
                        : "Must be an HTTPS amazonaws.com endpoint."
                    }
                  >
                    <input
                      id="wizard-endpoint"
                      type="text"
                      value={state.endpoint}
                      onChange={(event) => update({ endpoint: event.target.value })}
                      className={INPUT_CLASS}
                    />
                  </FormField>

                  <FormField
                    id="wizard-access-key"
                    label="Access key ID"
                    required={!isEdit}
                    error={errors.accessKeyId}
                    hint={isEdit ? "Leave blank to keep the existing access key." : undefined}
                  >
                    <div className="relative">
                      <input
                        id="wizard-access-key"
                        type={showAccessKey ? "text" : "password"}
                        value={state.accessKeyId}
                        autoComplete="off"
                        onChange={(event) => update({ accessKeyId: event.target.value })}
                        className={cn(INPUT_CLASS, "pr-10")}
                      />
                      <button
                        type="button"
                        onClick={() => setShowAccessKey((value) => !value)}
                        aria-label={showAccessKey ? "Hide access key ID" : "Show access key ID"}
                        className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-on-surface-variant hover:bg-surface-container"
                      >
                        {showAccessKey ? (
                          <EyeOff className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <Eye className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </FormField>

                  <FormField
                    id="wizard-secret-key"
                    label="Secret access key"
                    required={!isEdit}
                    error={errors.secretAccessKey}
                    hint={isEdit ? "Leave blank to keep the existing secret." : undefined}
                  >
                    <div className="relative">
                      <input
                        id="wizard-secret-key"
                        type={showSecret ? "text" : "password"}
                        value={state.secretAccessKey}
                        autoComplete="off"
                        onChange={(event) => update({ secretAccessKey: event.target.value })}
                        className={cn(INPUT_CLASS, "pr-10")}
                      />
                      <button
                        type="button"
                        onClick={() => setShowSecret((value) => !value)}
                        aria-label={showSecret ? "Hide secret access key" : "Show secret access key"}
                        className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-on-surface-variant hover:bg-surface-container"
                      >
                        {showSecret ? (
                          <EyeOff className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <Eye className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </FormField>

                  <FormField id="wizard-sse" label="Server-side encryption">
                    <select
                      id="wizard-sse"
                      value={state.sse}
                      onChange={(event) => update({ sse: event.target.value })}
                      className={INPUT_CLASS}
                    >
                      <option value="AES256">AES256</option>
                      {state.provider === "s3" ? <option value="aws:kms">aws:kms</option> : null}
                    </select>
                  </FormField>

                  {state.provider === "s3" && state.sse === "aws:kms" ? (
                    <FormField id="wizard-kms" label="KMS key ID">
                      <input
                        id="wizard-kms"
                        type="text"
                        value={state.kmsKeyId}
                        onChange={(event) => update({ kmsKeyId: event.target.value })}
                        className={INPUT_CLASS}
                      />
                    </FormField>
                  ) : null}
                </>
              ) : null}

              <div className="flex items-start gap-2 rounded-xl border border-mint-accent bg-soft-mint p-3">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-deep-teal" aria-hidden="true" />
                <span className="font-sans text-body-sm text-deep-teal">
                  Credentials are encrypted with AES-256-GCM before storage and are never returned
                  to the browser.
                </span>
              </div>
            </div>
          ) : null}

          {/* Step 3 — Test connection */}
          {step === 2 ? (
            <div className="flex flex-col gap-4">
              <ConnectionTestResult result={testResult} isTesting={testMutation.isPending} />
              {!testResult && !testMutation.isPending ? (
                <div className="flex flex-col gap-3 rounded-xl border border-outline bg-background p-4">
                  <span className="font-sans text-body-sm text-on-surface-variant">
                    Run a real connection test using a synthetic, randomly named object. Existing
                    patient documents are never read or modified.
                  </span>
                  <button
                    type="button"
                    onClick={() => testMutation.mutate()}
                    className="inline-flex w-fit items-center gap-1.5 rounded-full bg-deep-teal px-4 py-2 font-sans text-label-md text-on-primary transition-colors hover:bg-primary"
                  >
                    Run connection test
                  </button>
                </div>
              ) : null}
              {testResult && !testResult.ok ? (
                <button
                  type="button"
                  onClick={() => testMutation.mutate()}
                  disabled={testMutation.isPending}
                  className="inline-flex w-fit items-center gap-1.5 rounded-full border border-outline px-4 py-2 font-sans text-label-md text-on-surface disabled:opacity-60"
                >
                  Retry test
                </button>
              ) : null}
            </div>
          ) : null}

          {/* Step 4 — Review and save */}
          {step === 3 ? (
            <div className="flex flex-col gap-4">
              <dl className="grid grid-cols-1 gap-3 rounded-xl border border-outline bg-background p-4 sm:grid-cols-2">
                <div className="flex flex-col gap-0.5">
                  <dt className="font-sans text-label-md text-on-surface-variant">Provider</dt>
                  <dd className="font-sans text-body-sm text-on-surface">
                    {providerDisplayName(state.provider)}
                  </dd>
                </div>
                <div className="flex flex-col gap-0.5">
                  <dt className="font-sans text-label-md text-on-surface-variant">Label</dt>
                  <dd className="font-sans text-body-sm text-on-surface">{state.label}</dd>
                </div>
                {state.provider === "local" ? (
                  <div className="flex flex-col gap-0.5 sm:col-span-2">
                    <dt className="font-sans text-label-md text-on-surface-variant">Directory</dt>
                    <dd className="truncate font-sans text-body-sm text-on-surface">{state.localDir}</dd>
                  </div>
                ) : (
                  <>
                    <div className="flex flex-col gap-0.5">
                      <dt className="font-sans text-label-md text-on-surface-variant">Bucket</dt>
                      <dd className="font-sans text-body-sm text-on-surface">{state.bucket}</dd>
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <dt className="font-sans text-label-md text-on-surface-variant">
                        {state.provider === "r2" ? "Account ID" : "Region"}
                      </dt>
                      <dd className="font-sans text-body-sm text-on-surface">
                        {state.provider === "r2" ? state.accountId : state.region}
                      </dd>
                    </div>
                    <div className="flex flex-col gap-0.5 sm:col-span-2">
                      <dt className="font-sans text-label-md text-on-surface-variant">Credentials</dt>
                      <dd className="font-sans text-body-sm text-on-surface">
                        {state.accessKeyId || state.secretAccessKey
                          ? "New credentials will be encrypted and stored."
                          : isEdit
                            ? "Existing credentials will be kept."
                            : "Not provided"}
                      </dd>
                    </div>
                  </>
                )}
              </dl>

              <label className="flex items-start gap-2 rounded-xl border border-outline bg-surface p-3">
                <input
                  type="checkbox"
                  checked={state.isDefault}
                  onChange={(event) => update({ isDefault: event.target.checked })}
                  className="mt-0.5 h-4 w-4 rounded border-outline"
                />
                <span className="flex flex-col gap-0.5">
                  <span className="font-sans text-label-lg text-on-surface">
                    Set as default provider
                  </span>
                  <span className="font-sans text-body-sm text-on-surface-variant">
                    New uploads will use this provider. Existing documents stay accessible through
                    their own configuration and are not migrated.
                  </span>
                </span>
              </label>

              <div className="flex items-start gap-2 rounded-xl border border-mint-accent bg-soft-mint p-3">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-deep-teal" aria-hidden="true" />
                <span className="font-sans text-body-sm text-deep-teal">
                  This change is recorded in the storage audit log without any credential values.
                </span>
              </div>
            </div>
          ) : null}
            </div>
          </div>

          {/* Persistent action footer — mobile-এ safe-area সহ */}
          <DialogFooter className="safe-bottom mt-0 shrink-0 flex-row items-center justify-end gap-2 border-t border-outline bg-surface px-5 py-3 md:px-6 md:py-4">
            <button
              type="button"
              onClick={requestClose}
              disabled={saveMutation.isPending}
              className="rounded-full border border-outline px-4 py-2 font-sans text-label-md text-on-surface disabled:opacity-60"
            >
              Cancel
            </button>
            {step > 0 ? (
              <button
                type="button"
                onClick={handleBack}
                disabled={saveMutation.isPending}
                className="inline-flex items-center gap-1.5 rounded-full border border-outline px-4 py-2 font-sans text-label-md text-on-surface disabled:opacity-60"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Previous
              </button>
            ) : null}
            {step < STEPS.length - 1 ? (
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-1.5 rounded-full bg-deep-teal px-4 py-2 font-sans text-label-md text-on-primary transition-colors hover:bg-primary"
              >
                Next
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => saveMutation.mutate()}
                disabled={saveMutation.isPending}
                className="inline-flex items-center gap-1.5 rounded-full bg-deep-teal px-4 py-2 font-sans text-label-md text-on-primary transition-colors hover:bg-primary disabled:opacity-60"
              >
                {saveMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Check className="h-4 w-4" aria-hidden="true" />
                )}
                {isEdit ? "Save changes" : "Save configuration"}
              </button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirmClose}
        onOpenChange={setConfirmClose}
        title="Discard unsaved changes?"
        description="Your configuration changes have not been saved and will be lost."
        confirmLabel="Discard changes"
        destructive
        onConfirm={() => {
          setConfirmClose(false);
          onOpenChange(false);
        }}
      />
    </>
  );
}
