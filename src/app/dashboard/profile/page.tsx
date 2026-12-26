"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { Camera, CheckCircle2, Loader2, Upload } from "lucide-react";

import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { usersApi } from "@/lib/api/users";
import { useAuth } from "@/lib/auth/session";
import { isOptimizableImage } from "@/lib/media";

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

interface ProfileFormState {
  name: string;
  phone: string;
  bio: string;
}

interface ProfileFormErrors {
  name?: string;
  phone?: string;
  bio?: string;
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "P";
  return parts
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

/**
 * Editable profile form — server profile থেকে initial state নেয়।
 * Parent `key` দিয়ে remount করে, তাই effect-এ setState ছাড়াই server মান
 * প্রতিফলিত হয় (React Compiler-এর set-state-in-effect নিয়ম মেনে)।
 */
function ProfileFormFields({
  profile,
  onSaved,
}: {
  profile: { name: string; email: string; phone: string | null; bio: string | null };
  onSaved: () => void;
}) {
  const queryClient = useQueryClient();
  const { refresh } = useAuth();

  const [form, setForm] = useState<ProfileFormState>({
    name: profile.name ?? "",
    phone: profile.phone ?? "",
    bio: profile.bio ?? "",
  });
  const [errors, setErrors] = useState<ProfileFormErrors>({});

  const updateMutation = useMutation({
    mutationFn: () =>
      usersApi.updateProfile({
        name: form.name.trim(),
        phone: form.phone.trim() ? form.phone.trim() : null,
        bio: form.bio.trim() ? form.bio.trim() : null,
      }),
    onSuccess: () => {
      toast.success("Profile changes saved.");
      onSaved();
      void queryClient.invalidateQueries({ queryKey: ["user-profile"] });
      void refresh();
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  });

  const validate = (): boolean => {
    const next: ProfileFormErrors = {};
    const name = form.name.trim();
    if (name.length < 2) next.name = "Name must be at least 2 characters.";
    if (name.length > 100) next.name = "Name is too long.";
    const phone = form.phone.trim();
    if (phone && !/^\+?[0-9][0-9\s()-]{6,19}$/.test(phone)) {
      next.phone = "Enter a valid phone number (e.g., +880 1712-345678).";
    }
    if (form.bio.trim().length > 500) next.bio = "Bio must be 500 characters or fewer.";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (updateMutation.isPending) return;
    if (!validate()) return;
    updateMutation.mutate();
  };

  const handleReset = () => {
    setForm({
      name: profile.name ?? "",
      phone: profile.phone ?? "",
      bio: profile.bio ?? "",
    });
    setErrors({});
  };

  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2" noValidate>
      <FormField id="profile-name" label="Full Name" error={errors.name} required>
        <Input
          id="profile-name"
          value={form.name}
          onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))}
          aria-invalid={Boolean(errors.name)}
          maxLength={100}
        />
      </FormField>

      <FormField id="profile-email" label="Email Address" hint="Email cannot be changed here.">
        <Input id="profile-email" type="email" value={profile.email} readOnly disabled />
      </FormField>

      <FormField id="profile-phone" label="Phone Number" error={errors.phone}>
        <Input
          id="profile-phone"
          type="tel"
          value={form.phone}
          onChange={(event) => setForm((prev) => ({ ...prev, phone: event.target.value }))}
          placeholder="+880 1712-345678"
          aria-invalid={Boolean(errors.phone)}
          maxLength={20}
        />
      </FormField>

      <FormField id="profile-bio" label="About / Bio" error={errors.bio}>
        <Input
          id="profile-bio"
          value={form.bio}
          onChange={(event) => setForm((prev) => ({ ...prev, bio: event.target.value }))}
          placeholder="Optional short note"
          aria-invalid={Boolean(errors.bio)}
          maxLength={500}
        />
      </FormField>

      <div className="flex flex-col-reverse gap-2 border-t border-outline pt-4 sm:col-span-2 sm:flex-row sm:items-center sm:justify-end">
        <button
          type="button"
          onClick={handleReset}
          disabled={updateMutation.isPending}
          className="rounded-full border border-outline px-5 py-2.5 font-sans text-label-lg text-on-surface transition-colors hover:bg-surface-container disabled:opacity-60"
        >
          Reset
        </button>
        <button
          type="submit"
          disabled={updateMutation.isPending}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-deep-teal px-5 py-2.5 font-sans text-label-lg text-on-primary transition-colors hover:bg-primary disabled:cursor-not-allowed disabled:opacity-70"
        >
          {updateMutation.isPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Saving…</span>
            </>
          ) : (
            <>
              <Upload className="h-4 w-4" aria-hidden="true" />
              <span>Save Changes</span>
            </>
          )}
        </button>
      </div>
    </form>
  );
}

export default function PatientProfilePage() {
  const queryClient = useQueryClient();
  const { user, refresh } = useAuth();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [savedBanner, setSavedBanner] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const profileQuery = useQuery({
    queryKey: ["user-profile"],
    queryFn: () => usersApi.profile(),
  });

  const profile = profileQuery.data?.data;

  const uploadMutation = useMutation({
    mutationFn: (file: File) => usersApi.uploadAvatar(file),
    onSuccess: () => {
      toast.success("Profile photo updated.");
      setUploadError(null);
      void queryClient.invalidateQueries({ queryKey: ["user-profile"] });
      void refresh();
    },
    onError: (error) => {
      const message = getApiErrorMessage(error);
      setUploadError(message);
      toast.error(message);
    },
    onSettled: () => {
      if (fileInputRef.current) fileInputRef.current.value = "";
    },
  });

  const handleFileSelected = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    if (!ALLOWED_TYPES.includes(file.type)) {
      setUploadError("Only JPEG, PNG, and WebP images are accepted.");
      event.target.value = "";
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setUploadError("Image must be 2 MiB or smaller.");
      event.target.value = "";
      return;
    }
    if (uploadMutation.isPending) return;
    uploadMutation.mutate(file);
  };

  if (profileQuery.isLoading) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-24 w-full rounded-xl" />
        <Skeleton className="h-72 w-full rounded-xl" />
      </div>
    );
  }

  if (profileQuery.isError || !profile) {
    return (
      <ErrorState
        message={getApiErrorMessage(profileQuery.error)}
        onRetry={() => void profileQuery.refetch()}
      />
    );
  }

  const avatarUrl = profile.avatarUrl ?? user?.image ?? null;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <span className="font-sans text-label-md uppercase tracking-wider text-primary">
          Personal Information
        </span>
        <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
          My Profile
        </h1>
      </div>

      {savedBanner ? (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-mint-accent bg-soft-mint p-4"
        >
          <CheckCircle2 className="h-5 w-5 shrink-0 text-deep-teal" aria-hidden="true" />
          <span className="font-sans text-body-md text-deep-teal">
            Profile changes saved successfully.
          </span>
        </div>
      ) : null}

      <section className="flex flex-col gap-6 rounded-xl border border-outline bg-surface p-5 lg:p-6">
        {/* Avatar row */}
        <div className="flex flex-col gap-4 border-b border-outline pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            {isOptimizableImage(avatarUrl) ? (
              <span className="relative h-16 w-16 shrink-0 overflow-hidden rounded-full border border-mint-accent bg-soft-mint">
                <Image src={avatarUrl} alt={profile.name} fill sizes="64px" className="object-cover" />
              </span>
            ) : (
              <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border border-mint-accent bg-soft-mint font-display text-headline-md text-deep-teal">
                {initialsOf(profile.name)}
              </span>
            )}
            <div className="flex flex-col gap-1">
              <h2 className="font-display text-title-lg text-on-surface">{profile.name}</h2>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-soft-mint px-2.5 py-0.5 font-sans text-label-md text-deep-teal">
                  {user?.emailVerified ? "Email Verified" : "Email Unverified"}
                </span>
                <span className="font-sans text-body-sm text-on-surface-variant">
                  Patient Account
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <input
              ref={fileInputRef}
              type="file"
              accept={ALLOWED_TYPES.join(",")}
              onChange={handleFileSelected}
              className="hidden"
              aria-label="Upload profile photo"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadMutation.isPending}
              className="inline-flex items-center justify-center gap-2 rounded-full border border-outline bg-surface px-4 py-2 font-sans text-label-md text-on-surface transition-colors hover:bg-surface-container disabled:cursor-not-allowed disabled:opacity-60"
            >
              {uploadMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Camera className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{uploadMutation.isPending ? "Uploading…" : "Change Photo"}</span>
            </button>
            <span className="font-sans text-label-sm text-on-surface-variant">
              JPEG, PNG or WebP • max 2 MiB
            </span>
            {uploadError ? (
              <p role="alert" className="font-sans text-body-sm text-error">
                {uploadError}
              </p>
            ) : null}
          </div>
        </div>

        {/* Editable fields — backend-supported only */}
        <ProfileFormFields
          key={`${profile.name}-${profile.phone ?? ""}-${profile.bio ?? ""}`}
          profile={profile}
          onSaved={() => setSavedBanner(true)}
        />
      </section>
    </div>
  );
}
