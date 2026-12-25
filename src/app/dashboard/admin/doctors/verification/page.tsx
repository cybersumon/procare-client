"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { CheckCircle2, XCircle } from "lucide-react";

import { PatientStatusPill } from "@/components/patient/patient-ui";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { FormField } from "@/components/ui/form-field";
import { Pagination } from "@/components/ui/pagination";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { adminDoctorsApi, type AdminDoctorApplication } from "@/lib/api/doctors";
import { useAuth } from "@/lib/auth/session";
import { verificationLabel, verificationTone } from "@/lib/admin";
import { formatDhakaDateTime } from "@/lib/booking";
import { formatCurrency } from "@/lib/utils";

type StatusFilter = "pending" | "approved" | "rejected";

const FILTERS: Array<{ key: StatusFilter; label: string }> = [
  { key: "pending", label: "Pending" },
  { key: "approved", label: "Approved" },
  { key: "rejected", label: "Rejected" },
];

export default function AdminDoctorVerificationPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<StatusFilter>("pending");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [reviewTarget, setReviewTarget] = useState<{
    doctor: AdminDoctorApplication;
    action: "approve" | "reject";
  } | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [reasonError, setReasonError] = useState<string | null>(null);

  const applicationsQuery = useQuery({
    queryKey: ["admin-doctor-verification", status, page],
    queryFn: () => adminDoctorsApi.list({ status, page, limit: 10 }),
    enabled: user?.role === "admin",
  });

  const reviewMutation = useMutation({
    mutationFn: (target: { doctor: AdminDoctorApplication; action: "approve" | "reject" }) =>
      adminDoctorsApi.review(target.doctor.id, {
        action: target.action,
        ...(target.action === "reject" ? { rejectionReason: rejectionReason.trim() } : {}),
      }),
    onSuccess: (_data, variables) => {
      toast.success(
        variables.action === "approve"
          ? "Doctor approved and verified."
          : "Doctor application rejected.",
      );
      setReviewTarget(null);
      setRejectionReason("");
      setReasonError(null);
      void queryClient.invalidateQueries({ queryKey: ["admin-doctor-verification"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-doctors"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-count"] });
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error));
    },
  });

  if (user && user.role !== "admin") {
    return <ErrorState message="This page is available to administrators only." />;
  }

  const applications = applicationsQuery.data?.data ?? [];
  const total = applicationsQuery.data?.total ?? 0;
  const limit = applicationsQuery.data?.limit ?? 10;
  const selected = applications.find((item) => item.id === selectedId) ?? applications[0] ?? null;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-headline-lg-mobile text-on-surface lg:text-headline-lg">
          Doctor Approval Center
        </h1>
        <p className="font-sans text-body-md text-on-surface-variant">
          BM&amp;DC credential verification
        </p>
      </div>

      <div
        className="flex items-center gap-1 overflow-x-auto rounded-full border border-outline bg-surface p-1"
        role="tablist"
        aria-label="Filter by verification status"
      >
        {FILTERS.map((item) => {
          const active = status === item.key;
          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setStatus(item.key);
                setPage(1);
                setSelectedId(null);
              }}
              className={`shrink-0 rounded-full px-4 py-1.5 font-sans text-label-md transition-colors ${
                active
                  ? "bg-deep-teal text-on-primary"
                  : "text-on-surface-variant hover:bg-surface-container"
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {applicationsQuery.isLoading ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-24 w-full rounded-xl" />
        </div>
      ) : applicationsQuery.isError ? (
        <ErrorState
          message={getApiErrorMessage(applicationsQuery.error)}
          onRetry={() => void applicationsQuery.refetch()}
        />
      ) : applications.length === 0 ? (
        <EmptyState
          title={
            status === "pending"
              ? "No pending applications"
              : status === "approved"
                ? "No approved doctors"
                : "No rejected applications"
          }
          description="Doctor verification requests will appear here."
        />
      ) : (
        <>
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
            {/* List */}
            <section className="flex min-w-0 flex-col gap-2 lg:col-span-5">
              {applications.map((application) => {
                const active = selected?.id === application.id;
                return (
                  <button
                    key={application.id}
                    type="button"
                    onClick={() => setSelectedId(application.id)}
                    aria-pressed={active}
                    className={`flex flex-col gap-1 rounded-xl border p-4 text-left transition-colors ${
                      active
                        ? "border-deep-teal bg-soft-mint"
                        : "border-outline bg-surface hover:bg-surface-container"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-sans text-label-lg text-on-surface">
                        {application.name}
                      </span>
                      <PatientStatusPill
                        label={verificationLabel(application.verificationStatus)}
                        tone={verificationTone(application.verificationStatus)}
                      />
                    </div>
                    <span className="font-sans text-body-sm text-on-surface-variant">
                      {application.specialty}
                      {application.registrationNumber
                        ? ` • BM&DC ${application.registrationNumber}`
                        : ""}
                    </span>
                    <span className="font-sans text-body-sm tabular-nums text-on-surface-variant">
                      Submitted {formatDhakaDateTime(application.createdAt)}
                    </span>
                  </button>
                );
              })}
              <Pagination page={page} limit={limit} total={total} onPageChange={setPage} />
            </section>

            {/* Detail */}
            <section className="flex min-w-0 flex-col gap-4 rounded-xl border border-outline bg-surface p-5 lg:col-span-7">
              {selected ? (
                <>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex flex-col gap-0.5">
                      <h2 className="font-display text-title-lg text-on-surface">
                        {selected.name}
                      </h2>
                      <span className="font-sans text-body-sm text-on-surface-variant">
                        {selected.qualifications}
                        {selected.experienceYears !== undefined
                          ? ` • ${selected.experienceYears} years experience`
                          : ""}
                      </span>
                    </div>
                    <Link
                      href={`/dashboard/admin/doctors/${selected.id}`}
                      className="rounded-full border border-outline px-4 py-1.5 font-sans text-label-md text-on-surface transition-colors hover:bg-surface-container"
                    >
                      View Doctor
                    </Link>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="flex flex-col gap-0.5 rounded-lg bg-background p-4">
                      <span className="font-sans text-body-sm text-on-surface-variant">
                        BM&amp;DC Registration
                      </span>
                      <span className="font-sans text-label-lg text-on-surface">
                        {selected.registrationNumber ?? "Not provided"}
                      </span>
                    </div>
                    <div className="flex flex-col gap-0.5 rounded-lg bg-background p-4">
                      <span className="font-sans text-body-sm text-on-surface-variant">
                        Specialty
                      </span>
                      <span className="font-sans text-label-lg text-on-surface">
                        {selected.specialty}
                      </span>
                    </div>
                    <div className="flex flex-col gap-0.5 rounded-lg bg-background p-4">
                      <span className="font-sans text-body-sm text-on-surface-variant">
                        Chamber
                      </span>
                      <span className="font-sans text-label-lg text-on-surface">
                        {selected.clinic}
                      </span>
                      <span className="font-sans text-body-sm text-on-surface-variant">
                        {selected.city}
                      </span>
                    </div>
                    <div className="flex flex-col gap-0.5 rounded-lg bg-background p-4">
                      <span className="font-sans text-body-sm text-on-surface-variant">
                        Consultation Fee
                      </span>
                      <span className="font-sans text-label-lg tabular-nums text-on-surface">
                        {formatCurrency(selected.consultationFee)}
                      </span>
                    </div>
                  </div>

                  {selected.bio ? (
                    <div className="flex flex-col gap-1">
                      <span className="font-sans text-label-md text-on-surface-variant">
                        Biography
                      </span>
                      <p className="font-sans text-body-sm text-on-surface">{selected.bio}</p>
                    </div>
                  ) : null}

                  {selected.rejectionReason ? (
                    <div className="flex flex-col gap-1 rounded-lg border border-error/40 bg-background px-4 py-3">
                      <span className="font-sans text-label-md text-error">Rejection reason</span>
                      <span className="font-sans text-body-sm text-on-surface">
                        {selected.rejectionReason}
                      </span>
                    </div>
                  ) : null}

                  <div className="flex flex-col gap-1 rounded-lg border border-outline bg-background px-4 py-3">
                    <span className="font-sans text-label-md text-on-surface-variant">
                      Supporting Credentials
                    </span>
                    <span className="font-sans text-body-sm text-on-surface-variant">
                      Document uploads are not stored by the backend. Verification relies on the
                      submitted registration number and professional details above.
                    </span>
                  </div>

                  {selected.verificationStatus === "pending" ? (
                    <div className="flex flex-wrap items-center gap-2 border-t border-outline pt-4">
                      <button
                        type="button"
                        onClick={() => {
                          setRejectionReason("");
                          setReasonError(null);
                          setReviewTarget({ doctor: selected, action: "approve" });
                        }}
                        className="inline-flex items-center gap-1.5 rounded-full bg-deep-teal px-5 py-2.5 font-sans text-label-lg text-on-primary transition-colors hover:bg-primary"
                      >
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        Approve &amp; Verify Doctor
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRejectionReason("");
                          setReasonError(null);
                          setReviewTarget({ doctor: selected, action: "reject" });
                        }}
                        className="inline-flex items-center gap-1.5 rounded-full border border-error/40 px-5 py-2.5 font-sans text-label-lg text-error transition-colors hover:bg-surface-container"
                      >
                        <XCircle className="h-4 w-4" aria-hidden="true" />
                        Reject Application
                      </button>
                    </div>
                  ) : (
                    <p className="border-t border-outline pt-4 font-sans text-body-sm text-on-surface-variant">
                      This application has already been reviewed. Only pending applications can be
                      reviewed.
                    </p>
                  )}
                </>
              ) : null}
            </section>
          </div>
        </>
      )}

      {/* Rejection reason input — dialog-এর বাইরে রাখি যাতে dialog-এ focus trap না ভাঙে */}
      {reviewTarget?.action === "reject" ? (
        <section className="rounded-xl border border-outline bg-surface p-4">
          <FormField
            id="doctor-rejection-reason"
            label="Rejection Reason"
            error={reasonError ?? undefined}
            hint="Required when rejecting (3–500 characters)."
            required
          >
            <textarea
              id="doctor-rejection-reason"
              rows={3}
              value={rejectionReason}
              onChange={(event) => setRejectionReason(event.target.value)}
              className="rounded-lg border border-outline bg-surface px-3 py-2 font-sans text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </FormField>
        </section>
      ) : null}

      <ConfirmDialog
        open={Boolean(reviewTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setReviewTarget(null);
            setRejectionReason("");
            setReasonError(null);
          }
        }}
        title={
          reviewTarget?.action === "approve"
            ? "Approve doctor application"
            : "Reject doctor application"
        }
        description={
          reviewTarget?.action === "approve"
            ? `${reviewTarget.doctor.name} will be marked verified and granted the doctor role.`
            : `${reviewTarget?.doctor.name ?? "Doctor"} will be marked rejected with the provided reason.`
        }
        confirmLabel={reviewTarget?.action === "approve" ? "Approve & Verify" : "Reject"}
        destructive={reviewTarget?.action === "reject"}
        isPending={reviewMutation.isPending}
        onConfirm={() => {
          if (!reviewTarget) return;
          if (reviewTarget.action === "reject") {
            const trimmed = rejectionReason.trim();
            if (trimmed.length < 3 || trimmed.length > 500) {
              setReasonError("Rejection reason must be 3–500 characters.");
              return;
            }
          }
          reviewMutation.mutate(reviewTarget);
        }}
      />
    </div>
  );
}
