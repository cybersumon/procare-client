"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "react-toastify";
import {
  AlertTriangle,
  ArrowRight,
  Eye,
  EyeOff,
  Info,
  Loader2,
  UserCheck,
} from "lucide-react";

import { AuthShell } from "@/components/auth/auth-shell";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { authClient } from "@/lib/auth/client";
import { useAuth } from "@/lib/auth/session";
import { registerSchema, type RegisterInput } from "@/lib/validation/auth";

/** Password strength score (0–4) — length, uppercase, digit, symbol। */
function getPasswordStrength(password: string): number {
  let score = 0;
  if (password.length >= 8) score += 1;
  if (/[A-Z]/.test(password)) score += 1;
  if (/[0-9]/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;
  return score;
}

export default function RegisterPage() {
  const router = useRouter();
  const { refresh } = useAuth();
  const [formError, setFormError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<RegisterInput>({ resolver: zodResolver(registerSchema) });

  const passwordValue = watch("password") ?? "";
  const strength = getPasswordStrength(passwordValue);
  const strengthLabel =
    strength >= 4 ? "Strong password" : strength >= 2 ? "Moderate password" : "Weak password";

  const onSubmit = async (values: RegisterInput) => {
    setFormError(null);
    const result = await authClient.signUp.email({
      name: values.name,
      email: values.email,
      password: values.password,
    });
    if (result.error) {
      setFormError(result.error.message ?? "Unable to create your account.");
      return;
    }
    await refresh();
    toast.success("Account created. Please check your email to verify your address.");
    router.push("/dashboard");
    router.refresh();
  };

  return (
    <AuthShell
      imageSrc="/auth/register-hero.jpg"
      imageAlt="Doctor standing in a modern hospital corridor"
      badgeIcon={UserCheck}
      badgeText="Patient Registration Only"
      heading="Book trusted specialists across Bangladesh in minutes."
      description="Create your patient account to compare consultation fees in BDT, reserve real-time chamber slots, and pay securely via SSLCommerz."
      mobileAction={{ href: "/login", label: "Sign In" }}
      asideExtra={
        <div className="flex items-start gap-2 rounded-md border border-on-navy/10 bg-navy-elevated/80 p-4 backdrop-blur-sm">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-mint-accent" aria-hidden="true" />
          <span className="font-sans text-body-sm text-navy-muted">
            Self-registration creates a Patient account. Doctor, Facility Operator, and Admin access
            are provisioned separately by ProCare verification.
          </span>
        </div>
      }
    >
      {/* Top utility bar */}
      <div className="mx-auto flex w-full max-w-lg items-center justify-between gap-4">
        <span className="inline-flex items-center rounded-full border border-outline bg-surface px-4 py-1.5 font-sans text-label-md text-on-surface-variant">
          Patient registration
        </span>
        <Link
          href="/login"
          className="font-sans text-label-lg text-deep-teal transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Sign in
        </Link>
      </div>

      {/* Centered form card */}
      <div className="mx-auto my-auto w-full max-w-lg py-6 lg:py-8">
        <div className="flex flex-col gap-5 rounded-xl border border-outline bg-surface p-6 shadow-soft sm:p-8">
          <div className="flex flex-col gap-2">
            <span className="font-sans text-label-md uppercase tracking-wider text-primary">
              New Patient Account
            </span>
            <h1 className="font-display text-headline-lg-mobile text-on-surface md:text-headline-lg">
              Create your account
            </h1>
            <p className="font-sans text-body-md text-on-surface-variant">
              Register as a patient to book appointments and manage your care.
            </p>
          </div>

          {formError ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-md border border-error/30 bg-error/10 p-4"
            >
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-error" aria-hidden="true" />
              <div className="flex flex-col gap-1">
                <span className="font-sans text-label-lg text-error">Registration failed</span>
                <span className="font-sans text-body-sm text-on-surface">{formError}</span>
              </div>
            </div>
          ) : null}

          <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
            <FormField id="name" label="Full name" error={errors.name?.message} required>
              <Input
                id="name"
                autoComplete="name"
                placeholder="e.g. Rafia Tasnim"
                className="h-11 rounded-md bg-background px-4 text-body-md"
                aria-invalid={Boolean(errors.name)}
                {...register("name")}
              />
            </FormField>

            <FormField id="email" label="Email address" error={errors.email?.message} required>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                className="h-11 rounded-md bg-background px-4 text-body-md"
                aria-invalid={Boolean(errors.email)}
                {...register("email")}
              />
            </FormField>

            <FormField
              id="password"
              label="Password"
              error={errors.password?.message}
              hint="At least 6 characters with one uppercase and one lowercase letter."
              required
            >
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="Create a strong password"
                  className="h-11 rounded-md bg-background pl-4 pr-12 text-body-md"
                  aria-invalid={Boolean(errors.password)}
                  {...register("password")}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-secondary-text transition-colors hover:text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </FormField>

            {/* Password strength indicator */}
            <div className="flex flex-col gap-1.5">
              <div className="grid grid-cols-4 gap-1" aria-hidden="true">
                {[0, 1, 2, 3].map((index) => (
                  <span
                    key={index}
                    className={`h-1.5 rounded-full ${
                      index < strength
                        ? strength >= 3
                          ? "bg-success"
                          : "bg-primary"
                        : "bg-outline"
                    }`}
                  />
                ))}
              </div>
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`font-sans text-body-sm font-medium ${
                    strength >= 3 ? "text-success" : "text-on-surface-variant"
                  }`}
                >
                  {strengthLabel}
                </span>
                <span className="font-sans text-body-sm text-secondary-text">
                  8+ chars, uppercase &amp; symbol
                </span>
              </div>
            </div>

            <FormField
              id="confirmPassword"
              label="Confirm password"
              error={errors.confirmPassword?.message}
              required
            >
              <div className="relative">
                <Input
                  id="confirmPassword"
                  type={showConfirmPassword ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="Re-enter password"
                  className="h-11 rounded-md bg-background pl-4 pr-12 text-body-md"
                  aria-invalid={Boolean(errors.confirmPassword)}
                  {...register("confirmPassword")}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((value) => !value)}
                  aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
                  aria-pressed={showConfirmPassword}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-secondary-text transition-colors hover:text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {showConfirmPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </FormField>

            <button
              type="submit"
              disabled={isSubmitting}
              className="mt-1 inline-flex w-full items-center justify-center gap-2 rounded-full bg-deep-teal px-8 py-3.5 font-sans text-label-lg text-on-primary shadow-soft transition-colors hover:bg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-80"
            >
              <span>{isSubmitting ? "Creating account..." : "Create Patient Account"}</span>
              {isSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </form>
        </div>
      </div>

      {/* Footer */}
      <div className="mx-auto flex w-full max-w-lg flex-wrap items-center justify-between gap-2 text-on-surface-variant">
        <span className="font-sans text-body-sm">© 2026 ProCare Bangladesh</span>
        <span className="font-sans text-body-sm">
          Already registered?{" "}
          <Link
            href="/login"
            className="text-deep-teal transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Sign in
          </Link>
        </span>
      </div>
    </AuthShell>
  );
}
