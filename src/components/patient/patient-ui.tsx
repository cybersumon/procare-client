"use client";

import Image from "next/image";
import { Stethoscope } from "lucide-react";

import { isOptimizableImage } from "@/lib/media";

/** Patient dashboard-এ ব্যবহৃত ছোট reusable UI টুকরো। */

export function PatientAvatar({
  name,
  avatarUrl,
  size = "md",
}: {
  name: string;
  avatarUrl?: string | null;
  size?: "sm" | "md" | "lg";
}) {
  const dimension = size === "sm" ? "h-11 w-11" : size === "lg" ? "h-20 w-20" : "h-14 w-14";
  const sizes = size === "sm" ? "44px" : size === "lg" ? "80px" : "56px";
  if (isOptimizableImage(avatarUrl)) {
    return (
      <span className={`relative ${dimension} shrink-0 overflow-hidden rounded-lg bg-surface-container`}>
        <Image src={avatarUrl} alt={name} fill sizes={sizes} className="object-cover object-top" />
      </span>
    );
  }
  return (
    <span
      className={`flex ${dimension} shrink-0 items-center justify-center rounded-lg bg-surface-container text-primary`}
    >
      <Stethoscope className="h-6 w-6" aria-hidden="true" />
    </span>
  );
}

/** Appointment/payment status pill — রঙের সঙ্গে সবসময় পাঠ্য। */
export function PatientStatusPill({
  label,
  tone = "neutral",
}: {
  label: string;
  tone?: "success" | "neutral" | "danger" | "muted";
}) {
  const classes =
    tone === "success"
      ? "border-mint-accent bg-soft-mint text-deep-teal"
      : tone === "danger"
        ? "border-error/40 bg-surface text-error"
        : tone === "muted"
          ? "border-outline bg-surface-container text-on-surface-variant"
          : "border-outline bg-background text-on-surface";
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 font-sans text-label-md ${classes}`}
    >
      {label}
    </span>
  );
}

/** Appointment status → pill tone। */
export function appointmentTone(status: string): "success" | "neutral" | "danger" | "muted" {
  if (status === "confirmed" || status === "in_progress") return "success";
  if (status === "cancelled") return "danger";
  if (status === "completed") return "neutral";
  return "muted";
}

/** Payment status → pill tone। */
export function paymentTone(
  status: string | null | undefined,
): "success" | "neutral" | "danger" | "muted" {
  if (status === "paid") return "success";
  if (status === "failed" || status === "cancelled" || status === "expired") return "danger";
  if (status === "initiated" || status === "review") return "muted";
  return "neutral";
}
