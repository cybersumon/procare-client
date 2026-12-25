"use client";

import { useMemo, useRef, useState } from "react";
import Image from "next/image";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { BadgeCheck, Camera, Loader2 } from "lucide-react";

import { FormField } from "@/components/ui/form-field";
import { ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { doctorApi, type DoctorProfilePatch } from "@/lib/api/doctor";
import { usersApi } from "@/lib/api/users";
import { useAuth } from "@/lib/auth/session";
import { isOptimizableImage } from "@/lib/media";

interface ProfileFormState {
  clinic: string;
  city: string;
  qualifications: string;
  consultationFee: string;
  experienceYears: string;
  bio: string;
  languages: string;
  conditionsTreated: string;
}

function splitList(value: string): string[] {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export default function DoctorProfessionalProfilePage() {
  const queryClient = useQueryClient();
  const { refresh } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<Partial<ProfileFormState>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const applicationQuery = useQuery({
    queryKey: ["doctor-application"],
    queryFn: () => doctorApi.application(),
    retry: false,
  });
  const profileQuery = useQuery({
    queryKey: ["user-profile"],
    queryFn: () => usersApi.profile(),
    retry: false,
  });

  const application = applicationQuery.data?.data;
  const userProfile = profileQuery.data?.data;

  const form = useMemo<ProfileFormState>(() => {
    const base: ProfileFormState = {
      clinic: application?.clinic ?? "",
      city: application?.city ?? "",
      qualifications: application?.qualifications ?? "",
      consultationFee:
        typeof application?.consultationFee === "number" ? String(application.consultationFee) : "",
      experienceYears:
        typeof application?.experienceYears === "number" ? String(application.experienceYears) : "",
      bio: application?.bio ?? "",
      languages: (application?.languages ?? []).join(", "),
      conditionsTreated: (application?.conditionsTreated ?? []).join(", "),
    };
    return { ...base, ...draft };
  }, [application, draft]);

  const isApproved = application?.verificationStatus === "approved";
  const isVerified = isApproved && application?.verifiedBadge === true;
  const avatarUrl = userProfile?.avatarUrl ?? application?.avatarUrl ?? null;

  const updateMutation = useMutation({
    mutationFn: (body: DoctorProfilePatch) => doctorApi.updateProfile(body),
    onSuccess: () => {
      toast.success("Profile changes saved.");
      setFormError(null);
      setDraft({});
      void queryClient.invalidateQueries({ queryKey: ["doctor-application"] });
      void queryClient.invalidateQueries({ queryKey: ["user-profile"] });
    },
    onError: (error) => {
      const message = getApiErrorMessage(error);
      setFormError(message);
      toast.error(message);
    },
  });

  const avatarMutation = useMutation({
    mutationFn: (file: File) => usersApi.uploadAvatar(file),
    onSuccess: () => {
      toast.success("Profile photo updated.");
      void queryClient.invalidateQueries({ queryKey: ["user-profile"] });
      void queryClient.invalidateQueries({ queryKey: ["doctor-application"] });
      void refresh();
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  });

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!isApproved) {
      setFormError("Only approved doctors can update their public profile.");
      return;
    }
    const fee = Number(form.consultationFee);
    if (!Number.isInteger(fee) || fee < 100 || fee > 100_000) {
      setFormError("Consultation fee must be a whole number between 100 and 100,000.");
      return;
    }
    const experience = form.experienceYears.trim() ? Number(form.experienceYears) : undefined;
    if (experience !== undefined && (!Number.isInteger(experience) || experience < 0 || experience > 70)) {
      setFormError("Years of experience must be a whole number between 0 and 70.");
      return;
    }
    if (form.clinic.trim().length < 2) {
      setFormError("Chamber/clinic name must be at least 2 characters.");
      return;
    }
    if (form.city.trim().length < 2) {
      setFormError("City must be at least 2 characters.");
      return;
    }
    if (form.qualifications.trim().length < 2) {
      setFormError("Qualifications must be at least 2 characters.");
      return;
    }

    const body: DoctorProfilePatch = {
      clinic: form.clinic.trim(),
      city: form.city.trim(),
      qualifications: form.qualifications.trim(),
      consultationFee: fee,
      ...(form.bio.trim() ? { bio: form.bio.trim() } : {}),
      ...(experience !== undefined ? { experienceYears: experience } : {}),
      ...(splitList(form.languages).length > 0 ? { languages: splitList(form.languages) } : {}),
      ...(splitList(form.conditionsTreated).length > 0
        ? { conditionsTreated: splitList(form.conditionsTreated) }
        : {}),
    };
    setFormError(null);
    updateMutation.mutate(body);
  };

  const handleAvatarChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please choose an image file.");
      return;
    }
    avatarMutation.mutate(file);
  };

  if (applicationQuery.isLoading) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-40 w-full rounded-2xl" />
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    );
  }

  if (applicationQuery.isError || !application) {
    return (
      <ErrorState
        message={getApiErrorMessage(applicationQuery.error)}
        onRetry={() => void applicationQuery.refetch()}
      />
    );
  }

  const verificationLabel =
    application.verificationStatus === "approved"
      ? "Approved"
      : application.verificationStatus === "rejected"
        ? "Rejected"
        : "Pending review";

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
          Professional Profile
        </h1>
        <p className="font-sans text-body-md text-on-surface-variant">
          Manage your public doctor profile. Verification-controlled fields are read-only.
        </p>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Summary card */}
        <section className="flex min-w-0 flex-col gap-4 rounded-2xl border border-outline bg-surface p-5 text-center lg:col-span-4 lg:p-6">
          <div className="flex flex-col items-center gap-3">
            <span className="relative h-28 w-28 shrink-0 overflow-hidden rounded-full border-2 border-mint-accent bg-soft-mint">
              {isOptimizableImage(avatarUrl) ? (
                <Image
                  src={avatarUrl as string}
                  alt={application.name ?? "Doctor"}
                  fill
                  sizes="112px"
                  className="object-cover"
                />
              ) : (
                <span className="flex h-full w-full items-center justify-center font-display text-headline-md text-deep-teal">
                  {(application.name ?? "D").slice(0, 1).toUpperCase()}
                </span>
              )}
            </span>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleAvatarChange}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={avatarMutation.isPending}
              className="inline-flex items-center gap-1.5 rounded-full border border-outline px-3 py-1.5 font-sans text-label-md text-on-surface transition-colors hover:bg-surface-container disabled:opacity-60"
            >
              {avatarMutation.isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Camera className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {avatarMutation.isPending ? "Uploading…" : "Change Photo"}
            </button>
          </div>

          <div className="flex flex-col gap-0.5">
            <h2 className="font-display text-title-md text-on-surface">
              {application.name ?? "Doctor"}
            </h2>
            <p className="font-sans text-body-sm text-deep-teal">
              {application.specialty ?? "Specialty not set"}
            </p>
            <p className="font-sans text-body-sm text-on-surface-variant">
              {application.qualifications ?? "Qualifications not set"}
            </p>
          </div>

          <span
            className={`inline-flex w-fit items-center gap-1 self-center rounded-full border px-3 py-1 font-sans text-label-md ${
              isVerified
                ? "border-mint-accent bg-soft-mint text-deep-teal"
                : "border-outline bg-background text-on-surface-variant"
            }`}
          >
            <BadgeCheck className="h-4 w-4" aria-hidden="true" />
            {isVerified ? "Verified Doctor (Read-only)" : `Verification: ${verificationLabel}`}
          </span>

          <p className="font-sans text-body-sm tabular-nums text-on-surface-variant">
            Reg. No: {application.registrationNumber ?? "Not provided"} • Managed by Admin
          </p>

          {application.rejectionReason ? (
            <p className="font-sans text-body-sm text-error">
              Rejection reason: {application.rejectionReason}
            </p>
          ) : null}
        </section>

        {/* Edit form */}
        <section className="flex min-w-0 flex-col gap-4 rounded-2xl border border-outline bg-surface p-5 lg:col-span-8 lg:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-title-md text-on-surface">Edit Profile Information</h2>
            {!isApproved ? (
              <span className="rounded-full border border-outline bg-background px-2.5 py-0.5 font-sans text-label-md text-on-surface-variant">
                Read-only until approved
              </span>
            ) : null}
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField id="prof-specialty" label="Medical Specialty" hint="Managed by verification">
                <input
                  id="prof-specialty"
                  type="text"
                  value={application.specialty ?? ""}
                  readOnly
                  aria-readonly="true"
                  className="rounded-lg border border-outline bg-background px-3 py-2 font-sans text-body-sm text-on-surface-variant"
                />
              </FormField>
              <FormField id="prof-registration" label="Registration Number" hint="Managed by Admin">
                <input
                  id="prof-registration"
                  type="text"
                  value={application.registrationNumber ?? ""}
                  readOnly
                  aria-readonly="true"
                  className="rounded-lg border border-outline bg-background px-3 py-2 font-sans text-body-sm tabular-nums text-on-surface-variant"
                />
              </FormField>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField id="prof-clinic" label="Chamber / Clinic" required>
                <input
                  id="prof-clinic"
                  type="text"
                  value={form.clinic}
                  disabled={!isApproved}
                  onChange={(event) => setDraft({ ...draft, clinic: event.target.value })}
                  className="rounded-lg border border-outline bg-surface px-3 py-2 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring disabled:bg-background disabled:text-on-surface-variant"
                />
              </FormField>
              <FormField id="prof-city" label="City" required>
                <input
                  id="prof-city"
                  type="text"
                  value={form.city}
                  disabled={!isApproved}
                  onChange={(event) => setDraft({ ...draft, city: event.target.value })}
                  className="rounded-lg border border-outline bg-surface px-3 py-2 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring disabled:bg-background disabled:text-on-surface-variant"
                />
              </FormField>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField id="prof-qualifications" label="Qualifications" required>
                <input
                  id="prof-qualifications"
                  type="text"
                  value={form.qualifications}
                  disabled={!isApproved}
                  onChange={(event) => setDraft({ ...draft, qualifications: event.target.value })}
                  className="rounded-lg border border-outline bg-surface px-3 py-2 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring disabled:bg-background disabled:text-on-surface-variant"
                />
              </FormField>
              <FormField id="prof-fee" label="Default Consultation Fee (BDT)" required>
                <input
                  id="prof-fee"
                  type="number"
                  min={100}
                  max={100000}
                  step={1}
                  value={form.consultationFee}
                  disabled={!isApproved}
                  onChange={(event) => setDraft({ ...draft, consultationFee: event.target.value })}
                  className="rounded-lg border border-outline bg-surface px-3 py-2 font-sans text-body-sm tabular-nums text-on-surface focus:outline-none focus:ring-2 focus:ring-ring disabled:bg-background disabled:text-on-surface-variant"
                />
              </FormField>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField id="prof-experience" label="Years of Experience">
                <input
                  id="prof-experience"
                  type="number"
                  min={0}
                  max={70}
                  step={1}
                  value={form.experienceYears}
                  disabled={!isApproved}
                  onChange={(event) => setDraft({ ...draft, experienceYears: event.target.value })}
                  className="rounded-lg border border-outline bg-surface px-3 py-2 font-sans text-body-sm tabular-nums text-on-surface focus:outline-none focus:ring-2 focus:ring-ring disabled:bg-background disabled:text-on-surface-variant"
                />
              </FormField>
              <FormField id="prof-languages" label="Languages" hint="Comma separated">
                <input
                  id="prof-languages"
                  type="text"
                  value={form.languages}
                  disabled={!isApproved}
                  onChange={(event) => setDraft({ ...draft, languages: event.target.value })}
                  placeholder="e.g. Bangla, English"
                  className="rounded-lg border border-outline bg-surface px-3 py-2 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring disabled:bg-background disabled:text-on-surface-variant"
                />
              </FormField>
            </div>

            <FormField id="prof-conditions" label="Conditions Treated" hint="Comma separated">
              <input
                id="prof-conditions"
                type="text"
                value={form.conditionsTreated}
                disabled={!isApproved}
                onChange={(event) => setDraft({ ...draft, conditionsTreated: event.target.value })}
                placeholder="e.g. Hypertension, Diabetes"
                className="rounded-lg border border-outline bg-surface px-3 py-2 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring disabled:bg-background disabled:text-on-surface-variant"
              />
            </FormField>

            <FormField id="prof-bio" label="Clinical Biography">
              <textarea
                id="prof-bio"
                rows={4}
                value={form.bio}
                disabled={!isApproved}
                onChange={(event) => setDraft({ ...draft, bio: event.target.value })}
                className="rounded-xl border border-outline bg-background p-3 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring disabled:text-on-surface-variant"
              />
            </FormField>

            {formError ? (
              <div role="alert" className="rounded-lg border border-error/40 bg-surface px-3 py-2">
                <span className="font-sans text-body-sm text-error">{formError}</span>
              </div>
            ) : null}

            <div className="flex items-center justify-end gap-2">
              <button
                type="submit"
                disabled={!isApproved || updateMutation.isPending}
                className="inline-flex items-center gap-2 rounded-full bg-deep-teal px-5 py-2.5 font-sans text-label-lg text-on-primary transition-colors hover:bg-primary disabled:cursor-not-allowed disabled:opacity-60"
              >
                {updateMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Saving…</span>
                  </>
                ) : (
                  <span>Save Profile</span>
                )}
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
