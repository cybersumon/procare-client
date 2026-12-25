"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { ArrowDown, ArrowUp, CheckCircle2, Loader2, Plus, Save, X } from "lucide-react";

import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import {
  addHomepageSelection,
  HOMEPAGE_LIMITS,
  isHomepageConfigDirty,
  moveHomepageSelection,
  removeHomepageSelection,
  type HomepageSelectionKey,
} from "@/lib/admin";
import { adminHomepageApi, type AdminHomepageConfigPatch } from "@/lib/api/admin";
import { getApiErrorMessage } from "@/lib/api/client";
import { adminDoctorsApi } from "@/lib/api/doctors";
import { adminFacilitiesApi } from "@/lib/api/facilities";
import { useAuth } from "@/lib/auth/session";
import { formatDhakaDateTime } from "@/lib/booking";

interface DraftState {
  heroDoctorIds: string[];
  featuredSpecialistIds: string[];
  featuredFacilityIds: string[];
}

interface SelectionSectionProps {
  title: string;
  description: string;
  limit: number;
  selectedIds: string[];
  options: Array<{ id: string; label: string; meta: string }>;
  onAdd: (id: string) => void;
  onRemove: (id: string) => void;
  onMove: (id: string, direction: "up" | "down") => void;
  emptyLabel: string;
}

/** একটি curated list-এর selection, ordering ও limit UI (backend limit-এর সমান)। */
function SelectionSection({
  title,
  description,
  limit,
  selectedIds,
  options,
  onAdd,
  onRemove,
  onMove,
  emptyLabel,
}: SelectionSectionProps) {
  const [pick, setPick] = useState("");
  const optionMap = useMemo(() => new Map(options.map((item) => [item.id, item])), [options]);
  const available = options.filter((item) => !selectedIds.includes(item.id));

  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-outline bg-surface p-5 lg:p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-col gap-1">
          <h2 className="font-display text-title-lg text-on-surface">{title}</h2>
          <p className="font-sans text-body-sm text-on-surface-variant">{description}</p>
        </div>
        <span
          className={`shrink-0 rounded-full px-2.5 py-0.5 font-sans text-label-md tabular-nums ${
            selectedIds.length >= limit
              ? "bg-deep-teal text-on-primary"
              : "border border-outline bg-background text-on-surface-variant"
          }`}
        >
          {selectedIds.length} / {limit} slots filled
        </span>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <label className="sr-only" htmlFor={`pick-${title}`}>
          Select item to add
        </label>
        <select
          id={`pick-${title}`}
          value={pick}
          onChange={(event) => setPick(event.target.value)}
          disabled={available.length === 0 || selectedIds.length >= limit}
          className="min-w-0 flex-1 rounded-lg border border-outline bg-background px-3 py-2 font-sans text-body-md text-on-surface disabled:opacity-60"
        >
          <option value="">
            {available.length === 0 ? "No eligible items left" : "Select an eligible item…"}
          </option>
          {available.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label} — {item.meta}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => {
            onAdd(pick);
            setPick("");
          }}
          disabled={!pick || selectedIds.length >= limit}
          className="inline-flex items-center justify-center gap-1.5 rounded-full bg-deep-teal px-4 py-2 font-sans text-label-md text-on-primary transition-colors hover:bg-primary disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add
        </button>
      </div>

      {selectedIds.length === 0 ? (
        <p className="rounded-lg border border-dashed border-outline bg-background p-4 font-sans text-body-sm text-on-surface-variant">
          {emptyLabel}
        </p>
      ) : (
        <ol className="flex flex-col gap-2">
          {selectedIds.map((id, index) => {
            const option = optionMap.get(id);
            return (
              <li
                key={id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-outline bg-background p-3"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span className="font-sans text-label-md tabular-nums text-on-surface-variant">
                    {index + 1}.
                  </span>
                  <div className="flex min-w-0 flex-col">
                    <span className="truncate font-sans text-label-lg text-on-surface">
                      {option?.label ?? "Unavailable or ineligible item"}
                    </span>
                    <span className="truncate font-sans text-body-sm text-on-surface-variant">
                      {option?.meta ?? id}
                    </span>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onMove(id, "up")}
                    disabled={index === 0}
                    aria-label={`Move ${option?.label ?? "item"} up`}
                    className="rounded-full border border-outline p-1.5 text-on-surface transition-colors hover:bg-surface-container disabled:opacity-40"
                  >
                    <ArrowUp className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onMove(id, "down")}
                    disabled={index === selectedIds.length - 1}
                    aria-label={`Move ${option?.label ?? "item"} down`}
                    className="rounded-full border border-outline p-1.5 text-on-surface transition-colors hover:bg-surface-container disabled:opacity-40"
                  >
                    <ArrowDown className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemove(id)}
                    aria-label={`Remove ${option?.label ?? "item"}`}
                    className="rounded-full border border-error/40 p-1.5 text-error transition-colors hover:bg-surface-container"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

export default function AdminHomepageManagementPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<DraftState | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const configQuery = useQuery({
    queryKey: ["admin-homepage"],
    queryFn: () => adminHomepageApi.get(),
    enabled: user?.role === "admin",
    retry: false,
  });

  // শুধু approved + verifiedBadge doctor-ই backend-এ public-eligible; তাই সেগুলোই দেখাই।
  const doctorsQuery = useQuery({
    queryKey: ["admin-homepage-doctors"],
    queryFn: () => adminDoctorsApi.list({ status: "approved", limit: 50 }),
    enabled: user?.role === "admin",
    retry: false,
  });

  const facilitiesQuery = useQuery({
    queryKey: ["admin-homepage-facilities"],
    queryFn: () => adminFacilitiesApi.list({ status: "active", limit: 50 }),
    enabled: user?.role === "admin",
    retry: false,
  });

  const saved = configQuery.data?.data;

  const doctorOptions = useMemo(
    () =>
      (doctorsQuery.data?.data ?? [])
        .filter((doctor) => doctor.verifiedBadge)
        .map((doctor) => ({
          id: doctor.id,
          label: doctor.name,
          meta: `${doctor.specialty} • ${doctor.city}`,
        })),
    [doctorsQuery.data],
  );

  const facilityOptions = useMemo(
    () =>
      (facilitiesQuery.data?.data ?? []).map((facility) => ({
        id: facility.id,
        label: facility.name,
        meta: `${facility.city} • ${facility.type.replace("_", " ")}`,
      })),
    [facilitiesQuery.data],
  );

  const current: DraftState = draft ?? {
    heroDoctorIds: saved?.heroDoctorIds ?? [],
    featuredSpecialistIds: saved?.featuredSpecialistIds ?? [],
    featuredFacilityIds: saved?.featuredFacilityIds ?? [],
  };

  const dirty = saved ? isHomepageConfigDirty(saved, current) : false;

  const saveMutation = useMutation({
    mutationFn: (body: AdminHomepageConfigPatch) => adminHomepageApi.update(body),
    onSuccess: () => {
      setConfirmOpen(false);
      setDraft(null);
      toast.success("Homepage configuration saved.");
      void queryClient.invalidateQueries({ queryKey: ["admin-homepage"] });
      // Public homepage cache-ও stale করে দিই, যাতে নতুন curation সাথে সাথে দেখা যায়।
      void queryClient.invalidateQueries({ queryKey: ["homepage"] });
    },
    onError: (error) => {
      setConfirmOpen(false);
      toast.error(getApiErrorMessage(error));
    },
  });

  const updateList = (key: HomepageSelectionKey, updater: (list: string[]) => string[]) => {
    setDraft({ ...current, [key]: updater(current[key]) });
  };

  const handleAdd = (key: HomepageSelectionKey, limit: number, id: string) => {
    const result = addHomepageSelection(current[key], id, limit);
    if (result.error) {
      toast.error(result.error);
      return;
    }
    updateList(key, () => result.next);
  };

  if (user && user.role !== "admin") {
    return <ErrorState message="This page is available to platform administrators only." />;
  }

  const loading = configQuery.isLoading || doctorsQuery.isLoading || facilitiesQuery.isLoading;
  const loadError = configQuery.error ?? doctorsQuery.error ?? facilitiesQuery.error;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
            Homepage Management
          </h1>
          <p className="font-sans text-body-md text-on-surface-variant">
            Curate hero doctors, featured specialists and featured facilities shown on the public
            homepage.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setConfirmOpen(true)}
          disabled={!dirty || saveMutation.isPending}
          className="inline-flex items-center gap-1.5 rounded-full bg-deep-teal px-5 py-2.5 font-sans text-label-lg text-on-primary transition-colors hover:bg-primary disabled:cursor-not-allowed disabled:opacity-60"
        >
          {saveMutation.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Save className="h-4 w-4" aria-hidden="true" />
          )}
          {saveMutation.isPending ? "Saving…" : "Save Changes"}
        </button>
      </div>

      {saved ? (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-mint-accent bg-soft-mint px-4 py-3">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-deep-teal" aria-hidden="true" />
          <span className="font-sans text-body-sm text-deep-teal">
            Last updated {formatDhakaDateTime(saved.updatedAt)}
            {saved.updatedBy ? ` by admin ${saved.updatedBy}` : ""}.
          </span>
        </div>
      ) : null}

      {loading ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-48 w-full rounded-2xl" />
          <Skeleton className="h-48 w-full rounded-2xl" />
        </div>
      ) : loadError ? (
        <ErrorState
          message={getApiErrorMessage(loadError)}
          onRetry={() => {
            void configQuery.refetch();
            void doctorsQuery.refetch();
            void facilitiesQuery.refetch();
          }}
        />
      ) : !saved ? (
        <EmptyState
          title="Homepage configuration unavailable"
          description="The homepage configuration could not be loaded."
        />
      ) : (
        <div className="flex flex-col gap-6">
          <SelectionSection
            title="Hero Doctors"
            description="Doctors highlighted in the homepage hero section."
            limit={HOMEPAGE_LIMITS.heroDoctors}
            selectedIds={current.heroDoctorIds}
            options={doctorOptions}
            onAdd={(id) => handleAdd("heroDoctorIds", HOMEPAGE_LIMITS.heroDoctors, id)}
            onRemove={(id) => updateList("heroDoctorIds", (list) => removeHomepageSelection(list, id))}
            onMove={(id, direction) =>
              updateList("heroDoctorIds", (list) => moveHomepageSelection(list, id, direction))
            }
            emptyLabel="No hero doctors selected yet."
          />

          <SelectionSection
            title="Featured Specialists"
            description="Specialists shown in the featured specialists grid."
            limit={HOMEPAGE_LIMITS.featuredSpecialists}
            selectedIds={current.featuredSpecialistIds}
            options={doctorOptions}
            onAdd={(id) =>
              handleAdd("featuredSpecialistIds", HOMEPAGE_LIMITS.featuredSpecialists, id)
            }
            onRemove={(id) =>
              updateList("featuredSpecialistIds", (list) => removeHomepageSelection(list, id))
            }
            onMove={(id, direction) =>
              updateList("featuredSpecialistIds", (list) =>
                moveHomepageSelection(list, id, direction),
              )
            }
            emptyLabel="No featured specialists selected yet."
          />

          <SelectionSection
            title="Featured Facilities"
            description="Active facilities highlighted on the homepage."
            limit={HOMEPAGE_LIMITS.featuredFacilities}
            selectedIds={current.featuredFacilityIds}
            options={facilityOptions}
            onAdd={(id) =>
              handleAdd("featuredFacilityIds", HOMEPAGE_LIMITS.featuredFacilities, id)
            }
            onRemove={(id) =>
              updateList("featuredFacilityIds", (list) => removeHomepageSelection(list, id))
            }
            onMove={(id, direction) =>
              updateList("featuredFacilityIds", (list) =>
                moveHomepageSelection(list, id, direction),
              )
            }
            emptyLabel="No featured facilities selected yet."
          />

          <p className="font-sans text-body-sm text-on-surface-variant">
            Only approved, verified doctors and active facilities can be selected. The server
            re-validates every selection on save and rejects ineligible items.
          </p>
        </div>
      )}

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Save homepage configuration?"
        description="The public homepage will immediately reflect these curated selections."
        confirmLabel="Save Changes"
        onConfirm={() =>
          saveMutation.mutate({
            heroDoctorIds: current.heroDoctorIds,
            featuredSpecialistIds: current.featuredSpecialistIds,
            featuredFacilityIds: current.featuredFacilityIds,
          })
        }
        isPending={saveMutation.isPending}
      />
    </div>
  );
}
