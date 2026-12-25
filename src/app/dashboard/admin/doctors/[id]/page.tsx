"use client";

import { useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { ArrowLeft, Camera, ShieldAlert, Stethoscope } from "lucide-react";

import { PatientStatusPill } from "@/components/patient/patient-ui";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { adminUsersApi, type AdminUser } from "@/lib/api/admin";
import { adminDoctorsApi } from "@/lib/api/doctors";
import { adminFacilitiesApi } from "@/lib/api/facilities";
import { useAuth } from "@/lib/auth/session";
import {
  canToggleAccountStatus,
  nextAccountStatus,
  resolveAccountStatus,
  verificationLabel,
  verificationTone,
} from "@/lib/admin";
import { formatDhakaDateTime } from "@/lib/booking";
import { isOptimizableImage } from "@/lib/media";
import { formatCurrency } from "@/lib/utils";

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

export default function AdminDoctorDetailsPage() {
  const params = useParams<{ id: string }>();
  const doctorId = params.id;
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [statusTarget, setStatusTarget] = useState<AdminUser | null>(null);

  const doctorQuery = useQuery({
    queryKey: ["admin-doctor", doctorId],
    queryFn: () => adminDoctorsApi.get(doctorId),
    enabled: Boolean(doctorId) && user?.role === "admin",
    retry: false,
  });

  const doctor = doctorQuery.data?.data;

  const accountQuery = useQuery({
    queryKey: ["admin-doctor-account", doctor?.userId],
    queryFn: () => adminUsersApi.get(doctor!.userId),
    enabled: Boolean(doctor?.userId) && user?.role === "admin",
    retry: false,
  });

  // Affiliation list — সব facility-র doctor membership থেকে এই doctor-এর userId খুঁজি।
  const facilitiesQuery = useQuery({
    queryKey: ["admin-facilities-for-affiliation"],
    queryFn: () => adminFacilitiesApi.list({ limit: 50 }),
    enabled: user?.role === "admin",
    retry: false,
  });

  const facilities = useMemo(
    () => facilitiesQuery.data?.data ?? [],
    [facilitiesQuery.data],
  );

  const affiliationsQuery = useQuery({
    queryKey: ["admin-doctor-affiliations", doctor?.userId, facilities.map((f) => f.id).join(",")],
    queryFn: async () => {
      const results = await Promise.all(
        facilities.map(async (facility) => {
          const response = await adminFacilitiesApi.doctors(facility.id, { limit: 50 });
          return response.data
            .filter((membership) => membership.userId === doctor?.userId)
            .map((membership) => ({
              membershipId: membership.id,
              facilityId: facility.id,
              facilityName: facility.name,
              status: membership.status,
            }));
        }),
      );
      return results.flat();
    },
    enabled: Boolean(doctor?.userId) && facilities.length > 0,
    retry: false,
  });

  const avatarMutation = useMutation({
    mutationFn: (file: File) => adminDoctorsApi.uploadAvatar(doctorId, file),
    onSuccess: () => {
      toast.success("Doctor photo updated.");
      void queryClient.invalidateQueries({ queryKey: ["admin-doctor", doctorId] });
      void queryClient.invalidateQueries({ queryKey: ["admin-doctors"] });
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  });

  const statusMutation = useMutation({
    mutationFn: (target: AdminUser) =>
      adminUsersApi.setStatus(target.id, nextAccountStatus(target)),
    onSuccess: () => {
      toast.success("Account status updated.");
      setStatusTarget(null);
      void queryClient.invalidateQueries({ queryKey: ["admin-doctor-account", doctor?.userId] });
    },
    onError: (error) => {
      setStatusTarget(null);
      toast.error(getApiErrorMessage(error));
    },
  });

  if (user && user.role !== "admin") {
    return <ErrorState message="This page is available to administrators only." />;
  }

  if (doctorQuery.isLoading) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-40 w-full rounded-xl" />
        <Skeleton className="h-48 w-full rounded-xl" />
      </div>
    );
  }

  if (doctorQuery.isError || !doctor) {
    return (
      <div className="flex flex-col gap-4">
        <Link
          href="/dashboard/admin/doctors"
          className="inline-flex w-fit items-center gap-1.5 font-sans text-label-md text-deep-teal hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Doctors
        </Link>
        <ErrorState
          message={getApiErrorMessage(doctorQuery.error)}
          onRetry={() => void doctorQuery.refetch()}
        />
      </div>
    );
  }

  const account = accountQuery.data?.data;
  const accountStatus = account ? resolveAccountStatus(account) : null;
  const canToggle = account ? canToggleAccountStatus(user?.id, account) : false;
  const affiliations = affiliationsQuery.data ?? [];

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!ALLOWED_TYPES.includes(file.type)) {
      toast.error("Only JPEG, PNG, and WebP images are accepted.");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      toast.error("Image must be 2 MiB or smaller.");
      return;
    }
    avatarMutation.mutate(file);
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <Link
            href="/dashboard/admin/doctors"
            className="inline-flex w-fit items-center gap-1.5 font-sans text-label-md text-deep-teal hover:text-primary"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Doctors
          </Link>
          <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
            {doctor.name}
          </h1>
          <div className="flex flex-wrap items-center gap-2">
            <PatientStatusPill
              label={verificationLabel(doctor.verificationStatus)}
              tone={verificationTone(doctor.verificationStatus)}
            />
            {accountStatus ? (
              <PatientStatusPill
                label={accountStatus === "active" ? "Active" : "Suspended"}
                tone={accountStatus === "active" ? "success" : "danger"}
              />
            ) : null}
            {doctor.verifiedBadge ? (
              <PatientStatusPill label="BM&DC Verified Badge" tone="success" />
            ) : null}
          </div>
        </div>
        {canToggle && account ? (
          <button
            type="button"
            onClick={() => setStatusTarget(account)}
            className={`rounded-full border px-5 py-2.5 font-sans text-label-lg transition-colors ${
              nextAccountStatus(account) === "suspended"
                ? "border-error/40 text-error hover:bg-surface-container"
                : "border-outline text-on-surface hover:bg-surface-container"
            }`}
          >
            {nextAccountStatus(account) === "suspended" ? "Suspend Account" : "Reactivate Account"}
          </button>
        ) : null}
      </div>

      <div className="flex items-start gap-2 rounded-xl border border-mint-accent bg-soft-mint px-4 py-3">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-deep-teal" aria-hidden="true" />
        <span className="font-sans text-body-sm text-deep-teal">
          Professional credentials, qualifications, and biography are doctor-authored and cannot be
          silently overwritten by administrators.
        </span>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left column */}
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-8">
          <section className="flex flex-col gap-4 rounded-xl border border-outline bg-surface p-5 lg:p-6">
            <div className="flex flex-wrap items-center gap-4">
              <span className="relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-mint-accent bg-soft-mint">
                {isOptimizableImage(doctor.avatarUrl) ? (
                  <Image
                    src={doctor.avatarUrl}
                    alt={doctor.name}
                    fill
                    sizes="80px"
                    className="object-cover object-top"
                  />
                ) : (
                  <Stethoscope className="h-8 w-8 text-deep-teal" aria-hidden="true" />
                )}
              </span>
              <div className="flex min-w-0 flex-col gap-1">
                <span className="font-display text-title-lg text-on-surface">{doctor.name}</span>
                <span className="font-sans text-body-sm text-on-surface-variant">
                  {doctor.specialty} • {doctor.qualifications}
                </span>
                <span className="font-sans text-body-sm text-on-surface-variant">
                  {doctor.experienceYears !== undefined
                    ? `${doctor.experienceYears} years experience • `
                    : ""}
                  Fee: {formatCurrency(doctor.consultationFee)}
                </span>
              </div>
              <div className="ml-auto">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  aria-label="Upload doctor photo"
                  onChange={handleFileChange}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={avatarMutation.isPending}
                  className="inline-flex items-center gap-1.5 rounded-full border border-outline bg-surface px-4 py-2 font-sans text-label-md text-on-surface transition-colors hover:bg-surface-container disabled:opacity-60"
                >
                  <Camera className="h-4 w-4" aria-hidden="true" />
                  {avatarMutation.isPending ? "Uploading…" : "Change Photo"}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-0.5 rounded-lg bg-background p-4">
                <span className="font-sans text-body-sm text-on-surface-variant">
                  BM&amp;DC Registration
                </span>
                <span className="font-sans text-label-lg text-on-surface">
                  {doctor.registrationNumber ?? "Not provided"}
                </span>
              </div>
              <div className="flex flex-col gap-0.5 rounded-lg bg-background p-4">
                <span className="font-sans text-body-sm text-on-surface-variant">Chamber</span>
                <span className="font-sans text-label-lg text-on-surface">{doctor.clinic}</span>
                <span className="font-sans text-body-sm text-on-surface-variant">{doctor.city}</span>
              </div>
              <div className="flex flex-col gap-0.5 rounded-lg bg-background p-4">
                <span className="font-sans text-body-sm text-on-surface-variant">Registered</span>
                <span className="font-sans text-label-lg tabular-nums text-on-surface">
                  {formatDhakaDateTime(doctor.createdAt)}
                </span>
              </div>
              <div className="flex flex-col gap-0.5 rounded-lg bg-background p-4">
                <span className="font-sans text-body-sm text-on-surface-variant">
                  Verification Reviewed
                </span>
                <span className="font-sans text-label-lg tabular-nums text-on-surface">
                  {doctor.reviewedAt ? formatDhakaDateTime(doctor.reviewedAt) : "Not reviewed"}
                </span>
              </div>
            </div>

            {doctor.rejectionReason ? (
              <div className="flex flex-col gap-1 rounded-lg border border-error/40 bg-background px-4 py-3">
                <span className="font-sans text-label-md text-error">Rejection reason</span>
                <span className="font-sans text-body-sm text-on-surface">
                  {doctor.rejectionReason}
                </span>
              </div>
            ) : null}
          </section>

          <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-5 lg:p-6">
            <h2 className="font-display text-title-lg text-on-surface">Biography &amp; Scope</h2>
            <p className="font-sans text-body-md text-on-surface-variant">
              {doctor.bio ?? "No biography provided."}
            </p>
            {doctor.languages && doctor.languages.length > 0 ? (
              <div className="flex flex-col gap-1">
                <span className="font-sans text-label-md text-on-surface-variant">Languages</span>
                <span className="font-sans text-body-sm text-on-surface">
                  {doctor.languages.join(", ")}
                </span>
              </div>
            ) : null}
            {doctor.conditionsTreated && doctor.conditionsTreated.length > 0 ? (
              <div className="flex flex-col gap-1">
                <span className="font-sans text-label-md text-on-surface-variant">
                  Conditions Treated
                </span>
                <span className="font-sans text-body-sm text-on-surface">
                  {doctor.conditionsTreated.join(", ")}
                </span>
              </div>
            ) : null}
          </section>
        </div>

        {/* Right column */}
        <aside className="flex min-w-0 flex-col gap-6 lg:col-span-4">
          <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-5 lg:p-6">
            <h2 className="font-display text-title-lg text-on-surface">Facility Affiliations</h2>
            {affiliationsQuery.isLoading ? (
              <Skeleton className="h-24 w-full rounded-lg" />
            ) : affiliationsQuery.isError ? (
              <ErrorState
                message={getApiErrorMessage(affiliationsQuery.error)}
                onRetry={() => void affiliationsQuery.refetch()}
              />
            ) : affiliations.length === 0 ? (
              <EmptyState
                title="No affiliations"
                description="This doctor is not affiliated with any facility yet."
              />
            ) : (
              <div className="flex flex-col gap-2">
                {affiliations.map((affiliation) => (
                  <Link
                    key={affiliation.membershipId}
                    href={`/dashboard/admin/facilities/${affiliation.facilityId}`}
                    className="flex items-center justify-between gap-2 rounded-lg bg-background px-4 py-3 transition-colors hover:bg-surface-container"
                  >
                    <span className="min-w-0 truncate font-sans text-label-lg text-on-surface">
                      {affiliation.facilityName}
                    </span>
                    <PatientStatusPill
                      label={affiliation.status === "active" ? "Active" : affiliation.status}
                      tone={affiliation.status === "active" ? "success" : "muted"}
                    />
                  </Link>
                ))}
              </div>
            )}
            <p className="font-sans text-body-sm text-on-surface-variant">
              Manage affiliations from the facility details page.
            </p>
          </section>

          <section className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-5 lg:p-6">
            <h2 className="font-display text-title-lg text-on-surface">Account</h2>
            {accountQuery.isLoading ? (
              <Skeleton className="h-20 w-full rounded-lg" />
            ) : accountQuery.isError ? (
              <p className="font-sans text-body-sm text-on-surface-variant">
                {getApiErrorMessage(accountQuery.error)}
              </p>
            ) : account ? (
              <>
                <div className="flex flex-col gap-0.5 rounded-lg bg-background p-4">
                  <span className="font-sans text-body-sm text-on-surface-variant">Email</span>
                  <span className="break-all font-sans text-label-lg text-on-surface">
                    {account.email}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 rounded-lg bg-background p-4">
                  <span className="font-sans text-body-sm text-on-surface-variant">
                    Account Status
                  </span>
                  <PatientStatusPill
                    label={accountStatus === "active" ? "Active" : "Suspended"}
                    tone={accountStatus === "active" ? "success" : "danger"}
                  />
                </div>
                <div className="flex items-center justify-between gap-2 rounded-lg bg-background p-4">
                  <span className="font-sans text-body-sm text-on-surface-variant">
                    Email Verification
                  </span>
                  <PatientStatusPill
                    label={account.emailVerified ? "Verified" : "Unverified"}
                    tone={account.emailVerified ? "success" : "muted"}
                  />
                </div>
              </>
            ) : null}
          </section>
        </aside>
      </div>

      <ConfirmDialog
        open={Boolean(statusTarget)}
        onOpenChange={(open) => {
          if (!open) setStatusTarget(null);
        }}
        title={
          statusTarget && nextAccountStatus(statusTarget) === "suspended"
            ? "Suspend doctor account"
            : "Reactivate doctor account"
        }
        description={
          statusTarget && nextAccountStatus(statusTarget) === "suspended"
            ? `${statusTarget.name} will be suspended and all active sessions will be revoked. Professional verification status is unchanged.`
            : `${statusTarget?.name ?? "Doctor"} will be able to sign in again.`
        }
        confirmLabel={
          statusTarget && nextAccountStatus(statusTarget) === "suspended" ? "Suspend" : "Reactivate"
        }
        destructive={Boolean(statusTarget && nextAccountStatus(statusTarget) === "suspended")}
        isPending={statusMutation.isPending}
        onConfirm={() => {
          if (statusTarget) statusMutation.mutate(statusTarget);
        }}
      />
    </div>
  );
}
