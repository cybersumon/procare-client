"use client";

import { useMemo, useRef, useState } from "react";
import Image from "next/image";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import {
  Building2,
  Camera,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  LogOut,
  ShieldCheck,
  Smartphone,
} from "lucide-react";

import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { operatorFacilitiesApi } from "@/lib/api/facilities";
import { usersApi } from "@/lib/api/users";
import { authClient } from "@/lib/auth/client";
import { useAuth } from "@/lib/auth/session";
import { isOptimizableImage } from "@/lib/media";
import { passwordSchema } from "@/lib/validation/auth";

interface PasswordFormState {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

interface PasswordErrors {
  currentPassword?: string;
  newPassword?: string;
  confirmPassword?: string;
}

interface SessionItem {
  id: string;
  token: string;
  createdAt: string | Date;
  expiresAt: string | Date;
  ipAddress?: string | null;
  userAgent?: string | null;
}

function describeUserAgent(userAgent: string | null | undefined): string {
  if (!userAgent) return "Unknown device";
  const browser = /Edg\//.test(userAgent)
    ? "Edge"
    : /Chrome\//.test(userAgent)
      ? "Chrome"
      : /Firefox\//.test(userAgent)
        ? "Firefox"
        : /Safari\//.test(userAgent)
          ? "Safari"
          : "Browser";
  const os = /Windows/.test(userAgent)
    ? "Windows"
    : /Mac OS X|Macintosh/.test(userAgent)
      ? "macOS"
      : /Android/.test(userAgent)
        ? "Android"
        : /iPhone|iPad/.test(userAgent)
          ? "iOS"
          : /Linux/.test(userAgent)
            ? "Linux"
            : "Unknown OS";
  return `${browser} on ${os}`;
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "O";
  return parts
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export default function OperatorProfileSettingsPage() {
  const queryClient = useQueryClient();
  const { user, logout, refresh } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const [phoneDraft, setPhoneDraft] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSaved, setProfileSaved] = useState(false);

  const [form, setForm] = useState<PasswordFormState>({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [errors, setErrors] = useState<PasswordErrors>({});
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [passwordSaved, setPasswordSaved] = useState(false);
  const [signOutAllOpen, setSignOutAllOpen] = useState(false);

  const profileQuery = useQuery({
    queryKey: ["user-profile"],
    queryFn: () => usersApi.profile(),
    enabled: user?.role === "operator",
    retry: false,
  });

  const facilitiesQuery = useQuery({
    queryKey: ["operator-facilities"],
    queryFn: () => operatorFacilitiesApi.list(),
    enabled: user?.role === "operator",
    retry: false,
  });

  const sessionsQuery = useQuery({
    queryKey: ["auth-sessions"],
    queryFn: async () => {
      const result = await authClient.listSessions();
      if (result.error) throw new Error(result.error.message ?? "Could not load sessions.");
      return (result.data ?? []) as unknown as SessionItem[];
    },
    enabled: user?.role === "operator",
    retry: false,
  });

  const profile = profileQuery.data?.data;
  const facilities = useMemo(() => facilitiesQuery.data?.data ?? [], [facilitiesQuery.data]);

  const name = nameDraft ?? profile?.name ?? user?.name ?? "";
  const phone = phoneDraft ?? profile?.phone ?? "";
  const email = profile?.email ?? user?.email ?? "";
  const avatarUrl = profile?.avatarUrl ?? user?.image ?? null;

  const profileDirty =
    (nameDraft !== null && nameDraft !== (profile?.name ?? "")) ||
    (phoneDraft !== null && phoneDraft !== (profile?.phone ?? ""));

  const updateProfileMutation = useMutation({
    mutationFn: () =>
      usersApi.updateProfile({
        name: name.trim(),
        phone: phone.trim() ? phone.trim() : null,
      }),
    onSuccess: () => {
      toast.success("Profile changes saved.");
      setProfileError(null);
      setProfileSaved(true);
      setNameDraft(null);
      setPhoneDraft(null);
      void queryClient.invalidateQueries({ queryKey: ["user-profile"] });
      void refresh();
    },
    onError: (error) => {
      const message = getApiErrorMessage(error);
      setProfileError(message);
      toast.error(message);
    },
  });

  const avatarMutation = useMutation({
    mutationFn: (file: File) => usersApi.uploadAvatar(file),
    onSuccess: () => {
      toast.success("Profile photo updated.");
      void queryClient.invalidateQueries({ queryKey: ["user-profile"] });
      void refresh();
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  });

  const changePasswordMutation = useMutation({
    mutationFn: async () => {
      const result = await authClient.changePassword({
        currentPassword: form.currentPassword,
        newPassword: form.newPassword,
        revokeOtherSessions: true,
      });
      if (result.error) {
        throw new Error(result.error.message ?? "Could not update password.");
      }
      return result.data;
    },
    onSuccess: () => {
      toast.success("Password updated. Other sessions were signed out.");
      setPasswordSaved(true);
      setForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
      setErrors({});
      void queryClient.invalidateQueries({ queryKey: ["auth-sessions"] });
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  });

  const revokeSessionMutation = useMutation({
    mutationFn: async (token: string) => {
      const result = await authClient.revokeSession({ token });
      if (result.error) throw new Error(result.error.message ?? "Could not revoke session.");
      return result.data;
    },
    onSuccess: () => {
      toast.success("Session signed out.");
      void queryClient.invalidateQueries({ queryKey: ["auth-sessions"] });
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  });

  const revokeAllMutation = useMutation({
    mutationFn: async () => {
      const result = await authClient.revokeSessions();
      if (result.error) throw new Error(result.error.message ?? "Could not sign out sessions.");
      return result.data;
    },
    onSuccess: () => {
      setSignOutAllOpen(false);
      toast.success("All sessions signed out.");
      void logout();
    },
    onError: (error) => {
      setSignOutAllOpen(false);
      toast.error(getApiErrorMessage(error));
    },
  });

  const validatePassword = (): boolean => {
    const next: PasswordErrors = {};
    if (!form.currentPassword) next.currentPassword = "Current password is required.";
    const parsed = passwordSchema.safeParse(form.newPassword);
    if (!parsed.success) {
      next.newPassword = parsed.error.issues[0]?.message ?? "Invalid new password.";
    }
    if (form.confirmPassword !== form.newPassword) {
      next.confirmPassword = "Passwords do not match.";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handlePasswordSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setPasswordSaved(false);
    if (changePasswordMutation.isPending) return;
    if (!validatePassword()) return;
    changePasswordMutation.mutate();
  };

  const handleProfileSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setProfileSaved(false);
    if (updateProfileMutation.isPending) return;
    if (name.trim().length < 2) {
      setProfileError("Full name must be at least 2 characters.");
      return;
    }
    if (phone.trim() && phone.trim().length > 30) {
      setProfileError("Phone number must be 30 characters or fewer.");
      return;
    }
    setProfileError(null);
    updateProfileMutation.mutate();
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

  if (user && user.role !== "operator") {
    return <ErrorState message="This page is available to facility operators only." />;
  }

  if (!user) return null;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
            Profile &amp; Settings
          </h1>
          <p className="font-sans text-body-md text-on-surface-variant">
            Operator account &amp; security
          </p>
        </div>
        <button
          type="button"
          onClick={() => void logout()}
          className="inline-flex items-center gap-1.5 rounded-full border border-outline bg-surface px-4 py-2 font-sans text-label-md text-error transition-colors hover:bg-surface-container"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Sign Out
        </button>
      </div>

      <div className="flex items-start gap-2 rounded-xl border border-mint-accent bg-soft-mint px-4 py-3">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-deep-teal" aria-hidden="true" />
        <span className="font-sans text-body-sm text-deep-teal">
          Role, permissions, account status, and assigned facility scopes are managed by ProCare
          Administrators.
        </span>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left column */}
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-7">
          {/* Profile card */}
          <section className="flex flex-col gap-4 rounded-2xl border border-outline bg-surface p-5 lg:p-6">
            <div className="flex flex-wrap items-center gap-4">
              <span className="relative h-20 w-20 shrink-0 overflow-hidden rounded-full border-2 border-mint-accent bg-soft-mint">
                {isOptimizableImage(avatarUrl) ? (
                  <Image
                    src={avatarUrl}
                    alt={name || "Operator avatar"}
                    fill
                    sizes="80px"
                    className="object-cover"
                  />
                ) : (
                  <span className="flex h-full w-full items-center justify-center font-display text-headline-md text-deep-teal">
                    {initialsOf(name)}
                  </span>
                )}
              </span>
              <div className="flex min-w-0 flex-col gap-1">
                <span className="font-display text-title-lg text-on-surface">{name || "Operator"}</span>
                <span className="font-sans text-body-sm text-on-surface-variant">
                  Facility Operator • Active Account
                </span>
                <span
                  className={`w-fit rounded-full px-2.5 py-0.5 font-sans text-label-md ${
                    user.emailVerified
                      ? "bg-deep-teal text-on-primary"
                      : "border border-outline bg-background text-on-surface-variant"
                  }`}
                >
                  {user.emailVerified ? "Email Verified" : "Email Unverified"}
                </span>
              </div>
              <div className="ml-auto">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={handleAvatarChange}
                  aria-label="Upload profile photo"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={avatarMutation.isPending}
                  className="inline-flex items-center gap-1.5 rounded-full border border-outline bg-surface px-4 py-2 font-sans text-label-md text-on-surface transition-colors hover:bg-surface-container disabled:opacity-60"
                >
                  {avatarMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Camera className="h-4 w-4" aria-hidden="true" />
                  )}
                  {avatarMutation.isPending ? "Uploading…" : "Change Photo"}
                </button>
              </div>
            </div>

            {profileQuery.isLoading ? (
              <Skeleton className="h-40 w-full rounded-lg" />
            ) : profileQuery.isError ? (
              <ErrorState
                message={getApiErrorMessage(profileQuery.error)}
                onRetry={() => void profileQuery.refetch()}
              />
            ) : (
              <form onSubmit={handleProfileSubmit} className="flex flex-col gap-4" noValidate>
                <FormField id="operator-full-name" label="Full Name" required>
                  <Input
                    id="operator-full-name"
                    type="text"
                    value={name}
                    onChange={(event) => setNameDraft(event.target.value)}
                    autoComplete="name"
                  />
                </FormField>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <FormField id="operator-phone" label="Phone Number" hint="Optional, up to 30 characters">
                    <Input
                      id="operator-phone"
                      type="tel"
                      value={phone}
                      onChange={(event) => setPhoneDraft(event.target.value)}
                      autoComplete="tel"
                    />
                  </FormField>
                  <FormField id="operator-email" label="Work Email" hint="Email changes are managed by Better Auth">
                    <Input id="operator-email" type="email" value={email} readOnly disabled />
                  </FormField>
                </div>

                {profileError ? (
                  <div role="alert" className="rounded-lg border border-error/40 bg-surface px-3 py-2">
                    <span className="font-sans text-body-sm text-error">{profileError}</span>
                  </div>
                ) : null}

                {profileSaved ? (
                  <p role="status" className="flex items-center gap-1.5 font-sans text-body-sm text-deep-teal">
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    Profile changes saved.
                  </p>
                ) : null}

                <button
                  type="submit"
                  disabled={!profileDirty || updateProfileMutation.isPending}
                  className="inline-flex w-fit items-center justify-center gap-2 rounded-full bg-deep-teal px-5 py-2.5 font-sans text-label-lg text-on-primary transition-colors hover:bg-primary disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {updateProfileMutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>Saving…</span>
                    </>
                  ) : (
                    <span>Save Profile</span>
                  )}
                </button>
              </form>
            )}
          </section>

          {/* Security & Password */}
          <section className="flex flex-col gap-4 rounded-2xl border border-outline bg-surface p-5 lg:p-6">
            <h2 className="font-display text-title-lg text-on-surface">Security &amp; Password</h2>
            <form onSubmit={handlePasswordSubmit} className="flex flex-col gap-4" noValidate>
              <FormField
                id="operator-current-password"
                label="Current Password"
                error={errors.currentPassword}
                required
              >
                <div className="relative">
                  <Input
                    id="operator-current-password"
                    type={showCurrent ? "text" : "password"}
                    value={form.currentPassword}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, currentPassword: event.target.value }))
                    }
                    autoComplete="current-password"
                    aria-invalid={Boolean(errors.currentPassword)}
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrent((value) => !value)}
                    aria-label={showCurrent ? "Hide current password" : "Show current password"}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-on-surface-variant hover:bg-surface-container"
                  >
                    {showCurrent ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </FormField>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField
                  id="operator-new-password"
                  label="New Password"
                  error={errors.newPassword}
                  hint="Min. 6 chars with uppercase & lowercase."
                  required
                >
                  <div className="relative">
                    <Input
                      id="operator-new-password"
                      type={showNew ? "text" : "password"}
                      value={form.newPassword}
                      onChange={(event) =>
                        setForm((prev) => ({ ...prev, newPassword: event.target.value }))
                      }
                      autoComplete="new-password"
                      aria-invalid={Boolean(errors.newPassword)}
                      className="pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNew((value) => !value)}
                      aria-label={showNew ? "Hide new password" : "Show new password"}
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-on-surface-variant hover:bg-surface-container"
                    >
                      {showNew ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </FormField>

                <FormField
                  id="operator-confirm-password"
                  label="Confirm New Password"
                  error={errors.confirmPassword}
                  required
                >
                  <div className="relative">
                    <Input
                      id="operator-confirm-password"
                      type={showConfirm ? "text" : "password"}
                      value={form.confirmPassword}
                      onChange={(event) =>
                        setForm((prev) => ({ ...prev, confirmPassword: event.target.value }))
                      }
                      autoComplete="new-password"
                      aria-invalid={Boolean(errors.confirmPassword)}
                      className="pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirm((value) => !value)}
                      aria-label={showConfirm ? "Hide confirm password" : "Show confirm password"}
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-on-surface-variant hover:bg-surface-container"
                    >
                      {showConfirm ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </FormField>
              </div>

              {passwordSaved ? (
                <p role="status" className="flex items-center gap-1.5 font-sans text-body-sm text-deep-teal">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Password updated successfully.
                </p>
              ) : null}

              <button
                type="submit"
                disabled={changePasswordMutation.isPending}
                className="inline-flex w-fit items-center justify-center gap-2 rounded-full bg-deep-teal px-5 py-2.5 font-sans text-label-lg text-on-primary transition-colors hover:bg-primary disabled:cursor-not-allowed disabled:opacity-70"
              >
                {changePasswordMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Updating…</span>
                  </>
                ) : (
                  <span>Update Password</span>
                )}
              </button>
            </form>
          </section>

          {/* Notification preferences — unsupported */}
          <section className="flex flex-col gap-3 rounded-2xl border border-outline bg-surface p-5 lg:p-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-title-lg text-on-surface">
                Notification Preferences
              </h2>
              <span className="rounded-full border border-outline bg-background px-2.5 py-0.5 font-sans text-label-md text-on-surface-variant">
                Not available
              </span>
            </div>
            <p className="font-sans text-body-sm text-on-surface-variant">
              Per-user notification preferences are not supported by the current backend. ProCare
              sends appointment and payment notifications automatically to your account.
            </p>
          </section>
        </div>

        {/* Right column */}
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-5">
          {/* Assigned facilities */}
          <section className="flex flex-col gap-3 rounded-2xl border border-outline bg-surface p-5 lg:p-6">
            <h2 className="font-display text-title-md text-on-surface">
              Assigned Facilities (Admin-Scoped)
            </h2>
            {facilitiesQuery.isLoading ? (
              <Skeleton className="h-24 w-full rounded-lg" />
            ) : facilitiesQuery.isError ? (
              <ErrorState
                message={getApiErrorMessage(facilitiesQuery.error)}
                onRetry={() => void facilitiesQuery.refetch()}
              />
            ) : facilities.length === 0 ? (
              <EmptyState
                title="No assigned facilities"
                description="Contact a ProCare Platform Administrator for an operator assignment."
              />
            ) : (
              <div className="flex flex-col gap-2">
                {facilities.map((facility) => (
                  <div
                    key={facility.id}
                    className="flex items-start justify-between gap-3 rounded-lg bg-background p-4"
                  >
                    <div className="flex min-w-0 items-start gap-2">
                      <Building2
                        className="mt-0.5 h-4 w-4 shrink-0 text-deep-teal"
                        aria-hidden="true"
                      />
                      <div className="flex min-w-0 flex-col">
                        <span className="truncate font-sans text-label-lg text-on-surface">
                          {facility.name}
                        </span>
                        <span className="truncate font-sans text-body-sm text-on-surface-variant">
                          {facility.address}, {facility.city}
                        </span>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 font-sans text-label-md ${
                        facility.status === "active"
                          ? "bg-deep-teal text-on-primary"
                          : "border border-outline bg-surface text-on-surface-variant"
                      }`}
                    >
                      {facility.status === "active" ? "Active" : facility.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Account & session */}
          <section className="flex flex-col gap-3 rounded-2xl border border-outline bg-surface p-5 lg:p-6">
            <h2 className="font-display text-title-md text-on-surface">Account &amp; Session</h2>
            <div className="flex items-center justify-between gap-3 rounded-lg border border-mint-accent bg-soft-mint p-4">
              <div className="flex min-w-0 flex-col">
                <span className="truncate font-sans text-label-md text-deep-teal">{email}</span>
                <span className="font-sans text-body-sm text-on-surface">
                  {user.emailVerified ? "Primary email verified" : "Email not verified"}
                </span>
              </div>
              <span
                className={`shrink-0 rounded-full px-2.5 py-0.5 font-sans text-label-md ${
                  user.emailVerified
                    ? "bg-deep-teal text-on-primary"
                    : "border border-outline bg-surface text-on-surface-variant"
                }`}
              >
                {user.emailVerified ? "Verified" : "Unverified"}
              </span>
            </div>
            <div className="flex justify-between gap-2 font-sans text-body-sm">
              <span className="text-on-surface-variant">Account Role</span>
              <span className="text-on-surface">Facility Operator</span>
            </div>
            <div className="flex justify-between gap-2 font-sans text-body-sm">
              <span className="text-on-surface-variant">Account Status</span>
              <span className="text-on-surface">Active</span>
            </div>
          </section>

          {/* Active sessions */}
          <section className="flex flex-col gap-3 rounded-2xl border border-outline bg-surface p-5 lg:p-6">
            <h2 className="font-display text-title-md text-on-surface">Active Sessions</h2>
            {sessionsQuery.isLoading ? (
              <Skeleton className="h-20 w-full" />
            ) : sessionsQuery.isError ? (
              <ErrorState
                message={getApiErrorMessage(sessionsQuery.error)}
                onRetry={() => void sessionsQuery.refetch()}
              />
            ) : (sessionsQuery.data ?? []).length === 0 ? (
              <p className="font-sans text-body-sm text-on-surface-variant">
                No active sessions found.
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                {(sessionsQuery.data ?? []).map((session) => (
                  <div
                    key={session.id}
                    className="flex flex-col gap-2 rounded-lg bg-background p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 items-start gap-2">
                      <Smartphone
                        className="mt-0.5 h-4 w-4 shrink-0 text-deep-teal"
                        aria-hidden="true"
                      />
                      <div className="flex min-w-0 flex-col">
                        <span className="font-sans text-label-lg text-on-surface">
                          {describeUserAgent(session.userAgent)}
                        </span>
                        <span className="font-sans text-body-sm text-on-surface-variant">
                          Expires {new Date(session.expiresAt).toLocaleDateString("en-GB")}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => revokeSessionMutation.mutate(session.token)}
                      disabled={revokeSessionMutation.isPending}
                      className="shrink-0 rounded-full border border-outline px-3 py-1.5 font-sans text-label-md text-on-surface transition-colors hover:bg-surface-container disabled:opacity-60"
                    >
                      Sign out
                    </button>
                  </div>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => setSignOutAllOpen(true)}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-error/40 bg-surface py-2.5 font-sans text-label-lg text-error transition-colors hover:bg-surface-container"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>Sign Out All Sessions</span>
            </button>
          </section>

          <div className="flex items-center gap-2 rounded-xl border border-outline bg-soft-mint p-4">
            <ShieldCheck className="h-5 w-5 shrink-0 text-deep-teal" aria-hidden="true" />
            <span className="font-sans text-body-sm text-on-surface-variant">
              Passwords are managed by Better Auth. ProCare never stores or displays your password.
            </span>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={signOutAllOpen}
        onOpenChange={setSignOutAllOpen}
        title="Sign out all sessions?"
        description="This will sign out every active session, including this device. You will need to sign in again."
        confirmLabel="Sign Out All"
        cancelLabel="Cancel"
        destructive
        isPending={revokeAllMutation.isPending}
        onConfirm={() => revokeAllMutation.mutate()}
      />
    </div>
  );
}
