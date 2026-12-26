"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import {
  Activity,
  ChevronRight,
  Cloud,
  Database,
  HardDrive,
  History,
  Layers,
  Plus,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";

import { CardEntrance, StaggerGroup } from "@/components/motion";
import { ConnectionTestResult } from "@/components/admin/storage/connection-test-result";
import { ProviderConfigurationWizard } from "@/components/admin/storage/provider-configuration-wizard";
import { StorageAuditTable } from "@/components/admin/storage/storage-audit-table";
import { StorageDashboardSkeleton } from "@/components/admin/storage/storage-dashboard-skeleton";
import { StorageMetricCard } from "@/components/admin/storage/storage-metric-card";
import { StoragePolicySettings } from "@/components/admin/storage/storage-policy-settings";
import { StorageProviderCard } from "@/components/admin/storage/storage-provider-card";
import { StorageProviderCatalogCard } from "@/components/admin/storage/storage-provider-catalog-card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import {
  formatStorageBytes,
  providerDisplayName,
  storageManagementApi,
  type ConnectionTestResult as ConnectionTestResultData,
  type StorageConfig,
  type StorageProviderKind,
} from "@/lib/api/storage-management";
import { useAuth } from "@/lib/auth/session";
import { cn } from "@/lib/utils";

type TabKey = "overview" | "providers" | "policies" | "history" | "audit";

const TABS: Array<{ key: TabKey; label: string; icon: typeof Layers }> = [
  { key: "overview", label: "Overview", icon: Layers },
  { key: "providers", label: "Storage Providers", icon: Cloud },
  { key: "policies", label: "Storage Policies", icon: SlidersHorizontal },
  { key: "history", label: "Connection History", icon: Activity },
  { key: "audit", label: "Audit Logs", icon: History },
];

/** সমর্থিত provider — database-এ configuration না থাকলেও catalog-এ দেখানো হয়। */
const SUPPORTED_PROVIDERS: StorageProviderKind[] = ["s3", "r2", "local"];

export default function AdminStoragePage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<TabKey>("overview");
  const [wizardOpen, setWizardOpen] = useState(false);
  const [editingConfig, setEditingConfig] = useState<StorageConfig | null>(null);
  const [presetProvider, setPresetProvider] = useState<StorageProviderKind | null>(null);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [testResults, setTestResults] = useState<Record<string, ConnectionTestResultData>>({});
  const [defaultTarget, setDefaultTarget] = useState<StorageConfig | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<StorageConfig | null>(null);
  const [toggleTarget, setToggleTarget] = useState<StorageConfig | null>(null);
  // Wizard বন্ধ হওয়ার পর focus ফেরত দেওয়ার জন্য trigger element।
  const triggerRef = useRef<HTMLElement | null>(null);

  const overviewQuery = useQuery({
    queryKey: ["admin-storage-overview"],
    queryFn: () => storageManagementApi.overview(),
    enabled: user?.role === "admin",
    retry: false,
  });

  const overview = overviewQuery.data?.data;

  const configs = useMemo(() => overview?.configs ?? [], [overview]);
  const defaultConfig = useMemo(
    () => configs.find((config) => config.isDefault) ?? null,
    [configs],
  );
  const connectedCount = useMemo(
    () => configs.filter((config) => config.enabled && config.lastTestStatus === "success").length,
    [configs],
  );
  const recentTests = useMemo(
    () =>
      configs
        .filter((config) => config.lastTestedAt)
        .sort(
          (a, b) => new Date(b.lastTestedAt ?? 0).getTime() - new Date(a.lastTestedAt ?? 0).getTime(),
        ),
    [configs],
  );

  const testMutation = useMutation({
    mutationFn: (configId: string) => storageManagementApi.testConnection(configId),
    onMutate: (configId) => setTestingId(configId),
    onSuccess: (response, configId) => {
      setTestResults((current) => ({ ...current, [configId]: response.data }));
      if (response.data.ok) toast.success("Connection test passed.");
      else toast.error(response.data.message);
      void queryClient.invalidateQueries({ queryKey: ["admin-storage-overview"] });
    },
    onError: (error, configId) => {
      const message = getApiErrorMessage(error);
      setTestResults((current) => ({
        ...current,
        [configId]: { ok: false, steps: [], durationMs: 0, message },
      }));
      toast.error(message);
    },
    onSettled: () => setTestingId(null),
  });

  const defaultMutation = useMutation({
    mutationFn: (configId: string) => storageManagementApi.setDefault(configId),
    onSuccess: () => {
      toast.success("Default storage provider updated.");
      setDefaultTarget(null);
      void queryClient.invalidateQueries({ queryKey: ["admin-storage-overview"] });
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  });

  const toggleMutation = useMutation({
    mutationFn: (config: StorageConfig) =>
      storageManagementApi.updateConfig(config.id, { enabled: !config.enabled }),
    onSuccess: () => {
      toast.success("Provider status updated.");
      setToggleTarget(null);
      void queryClient.invalidateQueries({ queryKey: ["admin-storage-overview"] });
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  });

  const deleteMutation = useMutation({
    mutationFn: (configId: string) => storageManagementApi.removeConfig(configId),
    onSuccess: () => {
      toast.success("Storage configuration deleted.");
      setDeleteTarget(null);
      void queryClient.invalidateQueries({ queryKey: ["admin-storage-overview"] });
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  });

  // Wizard বন্ধ হওয়ার পর focus trigger element-এ ফেরত দিই (keyboard accessibility)।
  // Hook সবসময় একই ক্রমে চলতে হবে — early return-এর আগেই ডাকা হয়েছে।
  useEffect(() => {
    if (wizardOpen) return;
    const target = triggerRef.current;
    if (!target || !document.contains(target)) return;
    target.focus();
  }, [wizardOpen]);

  if (user && user.role !== "admin") {
    return <ErrorState message="This page is available to platform administrators only." />;
  }

  const openCreate = (provider: StorageProviderKind | null = null) => {
    triggerRef.current = document.activeElement as HTMLElement | null;
    setEditingConfig(null);
    setPresetProvider(provider);
    setWizardOpen(true);
  };

  const openEdit = (config: StorageConfig) => {
    triggerRef.current = document.activeElement as HTMLElement | null;
    setEditingConfig(config);
    setPresetProvider(null);
    setWizardOpen(true);
  };

  /**
   * Wizard `key` দিয়ে remount হয়, তাই Radix-এর নিজস্ব focus restoration চলে না।
   * খোলার আগে যে element focus-এ ছিল তা মনে রাখি এবং বন্ধ হলে সেখানেই ফেরত দিই।
   */
  const handleWizardOpenChange = (open: boolean) => {
    if (open) {
      triggerRef.current = document.activeElement as HTMLElement | null;
      setWizardOpen(true);
      return;
    }
    setWizardOpen(false);
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Breadcrumb + header */}
      <div className="flex flex-col gap-3">
        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-1.5 font-sans text-label-md text-on-surface-variant"
        >
          <Link href="/dashboard/admin" className="hover:text-on-surface">
            Admin
          </Link>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="text-on-surface">Storage Management</span>
        </nav>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-col gap-1">
            <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
              Storage Management
            </h1>
            <p className="max-w-2xl font-sans text-body-md text-on-surface-variant">
              Configure private medical document storage providers, connection health and upload
              policies.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => void overviewQuery.refetch()}
              disabled={overviewQuery.isFetching}
              className="inline-flex items-center gap-1.5 rounded-full border border-outline bg-surface px-4 py-2 font-sans text-label-md text-on-surface transition-colors hover:bg-surface-container focus:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60"
            >
              <RefreshCw
                className={cn("h-4 w-4", overviewQuery.isFetching && "animate-spin")}
                aria-hidden="true"
              />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => openCreate()}
              className="inline-flex items-center gap-1.5 rounded-full bg-deep-teal px-4 py-2 font-sans text-label-md text-on-primary transition-colors hover:bg-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add Storage Provider
            </button>
          </div>
        </div>
      </div>

      {/*
        Tabs — সব width-এ wrap করে, যাতে কোনো tab লুকিয়ে না থাকে বা
        horizontal scroll-এ হারিয়ে না যায়। বড় স্ক্রিনে pill bar।
      */}
      <div
        role="tablist"
        aria-label="Storage management sections"
        className="flex w-full flex-wrap items-center gap-1 rounded-xl border border-outline bg-surface p-1 sm:rounded-full"
      >
        {TABS.map((item) => {
          const active = tab === item.key;
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.key)}
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 font-sans text-label-md transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                active
                  ? "bg-deep-teal text-on-primary"
                  : "text-on-surface-variant hover:bg-surface-container hover:text-on-surface",
              )}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              {item.label}
            </button>
          );
        })}
      </div>

      {overviewQuery.isLoading ? (
        <StorageDashboardSkeleton />
      ) : overviewQuery.isError ? (
        <ErrorState
          message={getApiErrorMessage(overviewQuery.error)}
          onRetry={() => void overviewQuery.refetch()}
        />
      ) : !overview ? null : (
        <>
          {/* Overview tab */}
          {tab === "overview" ? (
            <div className="flex flex-col gap-5">
              <StaggerGroup className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <CardEntrance>
                  <StorageMetricCard
                    label="Configured providers"
                    value={configs.length}
                    hint="Database-backed configurations"
                    icon={Database}
                  />
                </CardEntrance>
                <CardEntrance>
                  <StorageMetricCard
                    label="Connected providers"
                    value={connectedCount}
                    hint="Last connection test passed"
                    icon={ShieldCheck}
                    tone={connectedCount > 0 ? "success" : "warning"}
                  />
                </CardEntrance>
                <CardEntrance>
                  <StorageMetricCard
                    label="Active default provider"
                    value={
                      defaultConfig ? providerDisplayName(defaultConfig.provider) : "Environment"
                    }
                    hint={defaultConfig ? defaultConfig.label : "Using server environment config"}
                    icon={Cloud}
                  />
                </CardEntrance>
                <CardEntrance>
                  <StorageMetricCard
                    label="Stored documents"
                    value={overview.usage.totalDocuments}
                    hint={`${formatStorageBytes(overview.usage.totalBytes)} total`}
                    icon={HardDrive}
                  />
                </CardEntrance>
              </StaggerGroup>

              {/* Status row — credential encryption ও ClamAV পাশাপাশি */}
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                {!overview.secretPersistenceAvailable ? (
                  <div className="flex items-start gap-3 rounded-xl border border-warning/30 bg-warning/10 p-4">
                    <ShieldCheck
                      className="mt-0.5 h-5 w-5 shrink-0 text-warning"
                      aria-hidden="true"
                    />
                    <div className="flex flex-col gap-0.5">
                      <span className="font-display text-title-md text-on-surface">
                        Credential encryption key is not configured
                      </span>
                      <span className="font-sans text-body-sm text-on-surface-variant">
                        Database-backed secret persistence is disabled. Set
                        MEDICAL_CONFIG_ENCRYPTION_KEY on the server to store provider credentials.
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start gap-3 rounded-xl border border-mint-accent bg-soft-mint p-4">
                    <ShieldCheck
                      className="mt-0.5 h-5 w-5 shrink-0 text-deep-teal"
                      aria-hidden="true"
                    />
                    <div className="flex flex-col gap-0.5">
                      <span className="font-display text-title-md text-on-surface">
                        Credential encryption is active
                      </span>
                      <span className="font-sans text-body-sm text-on-surface-variant">
                        Provider credentials are encrypted with AES-256-GCM before storage.
                      </span>
                    </div>
                  </div>
                )}

                {/* ClamAV connection status — প্রকৃত clamd PING যাচাই থেকে */}
                <section className="flex flex-col gap-2 rounded-xl border border-outline bg-surface p-4 shadow-soft">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="h-5 w-5 text-deep-teal" aria-hidden="true" />
                      <h2 className="font-display text-title-md text-on-surface">
                        Malware scanning (ClamAV)
                      </h2>
                    </div>
                    <span
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-sans text-label-md",
                        overview.scannerHealth.reachable
                          ? "border-mint-accent bg-soft-mint text-deep-teal"
                          : overview.scannerHealth.configured
                            ? "border-error/40 bg-surface text-error"
                            : "border-warning/30 bg-warning/10 text-warning",
                      )}
                    >
                      {overview.scannerHealth.reachable
                        ? "Connected"
                        : overview.scannerHealth.configured
                          ? "Unreachable"
                          : "Not configured"}
                    </span>
                  </div>
                  <p className="font-sans text-body-sm text-on-surface-variant">
                    {overview.scannerHealth.reachable
                      ? "clamd responded to a live PING. Uploads are scanned before they become available."
                      : (overview.scannerHealth.reason ??
                        "ClamAV is not reachable. Production uploads fail closed.")}
                  </p>
                </section>
              </div>

              {/* Available providers — configuration না থাকলেও discoverable */}
              <section className="flex flex-col gap-3">
                <div className="flex flex-col gap-0.5">
                  <h2 className="font-display text-title-lg text-on-surface">
                    Available storage providers
                  </h2>
                  <p className="font-sans text-body-sm text-on-surface-variant">
                    Supported backends. Configured instances appear under Storage Providers.
                  </p>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {SUPPORTED_PROVIDERS.map((provider) => (
                    <StorageProviderCatalogCard
                      key={provider}
                      provider={provider}
                      configuredCount={
                        configs.filter((config) => config.provider === provider).length
                      }
                      onConfigure={() => openCreate(provider)}
                    />
                  ))}
                </div>
              </section>

              <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-4 shadow-soft">
                  <h2 className="font-display text-title-md text-on-surface">Storage usage</h2>
                  {overview.usage.byProvider.length === 0 ? (
                    <p className="font-sans text-body-sm text-on-surface-variant">
                      No medical documents have been stored yet.
                    </p>
                  ) : (
                    <ul className="flex flex-col gap-2">
                      {overview.usage.byProvider.map((row) => (
                        <li
                          key={row.provider}
                          className="flex items-center justify-between gap-3 rounded-lg border border-outline bg-background p-3"
                        >
                          <span className="font-sans text-label-lg text-on-surface">
                            {providerDisplayName(row.provider as StorageConfig["provider"])}
                          </span>
                          <span className="font-sans text-body-sm tabular-nums text-on-surface-variant">
                            {row.documents} docs • {formatStorageBytes(row.bytes)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-4 shadow-soft">
                  <h2 className="font-display text-title-md text-on-surface">
                    Recent connection tests
                  </h2>
                  {recentTests.length === 0 ? (
                    <p className="font-sans text-body-sm text-on-surface-variant">
                      No connection tests have been run yet.
                    </p>
                  ) : (
                    <ul className="flex flex-col gap-2">
                      {recentTests.slice(0, 5).map((config) => (
                        <li
                          key={config.id}
                          className="flex items-center justify-between gap-3 rounded-lg border border-outline bg-background p-3"
                        >
                          <span className="font-sans text-label-lg text-on-surface">
                            {config.label}
                          </span>
                          <span
                            className={cn(
                              "font-sans text-label-md",
                              config.lastTestStatus === "success" ? "text-success" : "text-error",
                            )}
                          >
                            {config.lastTestStatus === "success" ? "Passed" : "Failed"}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </div>

              <section className="flex flex-col gap-3">
                <h2 className="font-display text-title-lg text-on-surface">Recent storage activity</h2>
                <StorageAuditTable entries={overview.audit.slice(0, 5)} />
              </section>
            </div>
          ) : null}

          {/* Providers tab */}
          {tab === "providers" ? (
            <div className="flex flex-col gap-4">
              {configs.length === 0 ? (
                <>
                  <EmptyState
                    title="No storage providers configured"
                    description="Add Amazon S3 or Cloudflare R2 to manage medical document storage from the dashboard."
                    action={
                      <button
                        type="button"
                        onClick={() => openCreate()}
                        className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-deep-teal px-4 py-2 font-sans text-label-md text-on-primary"
                      >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                        Add Storage Provider
                      </button>
                    }
                  />
                  {/* Configuration না থাকলেও সমর্থিত provider গুলো এখান থেকেই শুরু করা যায় */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    {SUPPORTED_PROVIDERS.map((provider) => (
                      <StorageProviderCatalogCard
                        key={provider}
                        provider={provider}
                        configuredCount={0}
                        onConfigure={() => openCreate(provider)}
                      />
                    ))}
                  </div>
                </>
              ) : (
                <StaggerGroup className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  {configs.map((config) => (
                    <CardEntrance key={config.id} className="flex flex-col gap-3">
                      <StorageProviderCard
                        config={config}
                        isTesting={testingId === config.id}
                        onTest={() => testMutation.mutate(config.id)}
                        onManage={() => openEdit(config)}
                        onSetDefault={() => setDefaultTarget(config)}
                        onToggleEnabled={() => setToggleTarget(config)}
                        onDelete={() => setDeleteTarget(config)}
                      />
                      {testResults[config.id] ? (
                        <ConnectionTestResult
                          result={testResults[config.id]}
                          isTesting={testingId === config.id}
                        />
                      ) : null}
                    </CardEntrance>
                  ))}
                </StaggerGroup>
              )}
            </div>
          ) : null}

          {/* Policies tab */}
          {tab === "policies" ? (
            <StoragePolicySettings
              key={`${overview.policy.maxFileBytes ?? "none"}-${overview.policy.maxPatientBytes ?? "none"}`}
              maxFileBytes={overview.policy.maxFileBytes}
              maxPatientBytes={overview.policy.maxPatientBytes}
            />
          ) : null}

          {/* Connection history tab */}
          {tab === "history" ? (
            <section className="flex flex-col gap-3">
              <h2 className="font-display text-title-lg text-on-surface">Connection History</h2>
              {recentTests.length === 0 ? (
                <EmptyState
                  title="No connection tests yet"
                  description="Run a connection test from a provider card to see results here."
                  action={
                    <button
                      type="button"
                      onClick={() => setTab("providers")}
                      className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-outline px-4 py-2 font-sans text-label-md text-on-surface"
                    >
                      Go to Storage Providers
                    </button>
                  }
                />
              ) : (
                <div className="flex flex-col gap-3">
                  {recentTests.map((config) => (
                    <div
                      key={config.id}
                      className="flex flex-col gap-2 rounded-2xl border border-outline bg-surface p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-display text-title-md text-on-surface">
                          {config.label}
                        </span>
                        <span
                          className={cn(
                            "font-sans text-label-md",
                            config.lastTestStatus === "success" ? "text-success" : "text-error",
                          )}
                        >
                          {config.lastTestStatus === "success" ? "Passed" : "Failed"}
                        </span>
                      </div>
                      {config.lastTestMessage ? (
                        <span className="font-sans text-body-sm text-on-surface-variant">
                          {config.lastTestMessage}
                        </span>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
            </section>
          ) : null}

          {/* Audit tab */}
          {tab === "audit" ? (
            <section className="flex flex-col gap-3">
              <h2 className="font-display text-title-lg text-on-surface">Storage Audit Logs</h2>
              <StorageAuditTable entries={overview.audit} />
            </section>
          ) : null}
        </>
      )}

      <ProviderConfigurationWizard
        key={`${wizardOpen ? "open" : "closed"}-${editingConfig?.id ?? "new"}-${presetProvider ?? "none"}`}
        open={wizardOpen}
        onOpenChange={handleWizardOpenChange}
        editingConfig={editingConfig}
        presetProvider={presetProvider}
      />

      <ConfirmDialog
        open={Boolean(defaultTarget)}
        onOpenChange={(open) => !open && setDefaultTarget(null)}
        title="Change the default storage provider?"
        description={`New uploads will use ${defaultTarget?.label ?? "the selected provider"}. Existing documents remain accessible through their own configuration and are not migrated automatically.`}
        confirmLabel="Set as default"
        isPending={defaultMutation.isPending}
        onConfirm={() => defaultTarget && defaultMutation.mutate(defaultTarget.id)}
      />

      <ConfirmDialog
        open={Boolean(toggleTarget)}
        onOpenChange={(open) => !open && setToggleTarget(null)}
        title={toggleTarget?.enabled ? "Disable this provider?" : "Enable this provider?"}
        description={
          toggleTarget?.enabled
            ? "Disabled providers cannot be set as default. Existing documents remain accessible."
            : "The provider becomes available for selection as the default storage provider."
        }
        confirmLabel={toggleTarget?.enabled ? "Disable provider" : "Enable provider"}
        destructive={Boolean(toggleTarget?.enabled)}
        isPending={toggleMutation.isPending}
        onConfirm={() => toggleTarget && toggleMutation.mutate(toggleTarget)}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete this storage configuration?"
        description="This is only allowed when no medical documents reference the configuration. The default provider cannot be deleted."
        confirmLabel="Delete configuration"
        destructive
        isPending={deleteMutation.isPending}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
      />
    </div>
  );
}
