"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "react-toastify";
import {
  AlertCircle,
  ArrowRight,
  CalendarCheck,
  ChevronRight,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
} from "lucide-react";

import { AuthShell } from "@/components/auth/auth-shell";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { authClient } from "@/lib/auth/client";
import { resolvePostLoginPath } from "@/lib/auth/roles";
import { normalizeSessionUser, useAuth } from "@/lib/auth/session";
import { loginSchema, type LoginInput } from "@/lib/validation/auth";

export default function LoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { refresh } = useAuth();
  const [formError, setFormError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({ resolver: zodResolver(loginSchema) });

  const onSubmit = async (values: LoginInput) => {
    setFormError(null);
    const result = await authClient.signIn.email({
      email: values.email,
      password: values.password,
    });
    if (result.error) {
      setFormError(result.error.message ?? "Unable to sign in. Please check your credentials.");
      return;
    }
    await refresh();
    // Role-ভিত্তিক dashboard destination — session user থেকে role নেওয়া হয়।
    const session = await authClient.getSession();
    const sessionUser = normalizeSessionUser(session?.data?.user);
    toast.success("Signed in successfully.");
    router.push(resolvePostLoginPath(searchParams.get("next"), sessionUser?.role));
    router.refresh();
  };

  return (
    <AuthShell
      imageSrc="/auth/login-hero.jpg"
      imageAlt="Doctor consulting a patient in a clinic room"
      badgeIcon={ShieldCheck}
      badgeText="Better Auth • Encrypted Session"
      heading="Your appointments, prescriptions, and care timeline in one place."
      description="Sign in to manage upcoming consultations across Dhaka, Chattogram, and Sylhet, download verified receipts, and continue your booking seamlessly."
      mobileAction={{ href: "/register", label: "Create account" }}
      asideExtra={
        <div className="grid grid-cols-2 gap-4 border-t border-on-navy/15 pt-4">
          <div className="flex flex-col gap-1 rounded-md border border-on-navy/10 bg-navy-elevated/80 p-4 backdrop-blur-sm">
            <span className="font-display text-title-md tabular-nums text-mint-accent">
              120+ Doctors
            </span>
            <span className="font-sans text-body-sm text-navy-muted">BM&amp;DC verified specialists</span>
          </div>
          <div className="flex flex-col gap-1 rounded-md border border-on-navy/10 bg-navy-elevated/80 p-4 backdrop-blur-sm">
            <span className="font-display text-title-md text-mint-accent">SSLCommerz</span>
            <span className="font-sans text-body-sm text-navy-muted">Hosted BDT checkout</span>
          </div>
        </div>
      }
    >
      {/* Top utility bar */}
      <div className="mx-auto flex w-full max-w-lg items-center justify-between gap-4">
        <span className="inline-flex items-center rounded-full border border-outline bg-surface px-4 py-1.5 font-sans text-label-md text-on-surface-variant">
          Secure sign in
        </span>
        <Link
          href="/register"
          className="font-sans text-label-lg text-deep-teal transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Create account
        </Link>
      </div>

      {/* Centered form card */}
      <div className="mx-auto my-auto w-full max-w-lg py-6 lg:py-8">
        <div className="flex flex-col gap-6 rounded-xl border border-outline bg-surface p-6 shadow-soft sm:p-8">
          <div className="flex flex-col gap-2">
            <span className="font-sans text-label-md uppercase tracking-wider text-primary">
              Welcome Back
            </span>
            <h1 className="font-display text-headline-lg-mobile text-on-surface md:text-headline-lg">
              Sign in to ProCare
            </h1>
            <p className="font-sans text-body-md text-on-surface-variant">
              Access your patient appointments, facility bookings, and account settings.
            </p>
          </div>

          {formError ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-md border border-error/30 bg-error/10 p-4"
            >
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-error" aria-hidden="true" />
              <div className="flex flex-col gap-1">
                <span className="font-sans text-label-lg text-error">Sign in failed</span>
                <span className="font-sans text-body-sm text-on-surface">{formError}</span>
              </div>
            </div>
          ) : null}

          <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
            <FormField id="email" label="Email address" error={errors.email?.message} required>
              <div className="relative">
                <Mail
                  className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-secondary-text"
                  aria-hidden="true"
                />
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  className="h-12 rounded-md bg-background pl-10 pr-4 text-body-md"
                  aria-invalid={Boolean(errors.email)}
                  {...register("email")}
                />
              </div>
            </FormField>

            <FormField id="password" label="Password" error={errors.password?.message} required>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-secondary-text"
                  aria-hidden="true"
                />
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  className="h-12 rounded-md bg-background pl-10 pr-12 text-body-md"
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

            <button
              type="submit"
              disabled={isSubmitting}
              className="mt-1 inline-flex w-full items-center justify-center gap-2 rounded-full bg-deep-teal px-8 py-3.5 font-sans text-label-lg text-on-primary shadow-soft transition-colors hover:bg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-80"
            >
              <span>{isSubmitting ? "Signing In..." : "Sign In to ProCare"}</span>
              {isSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </form>

          <div className="flex items-start gap-2 rounded-md border border-outline bg-soft-mint p-4">
            <CalendarCheck className="mt-0.5 h-4 w-4 shrink-0 text-deep-teal" aria-hidden="true" />
            <p className="font-sans text-body-sm text-on-surface-variant">
              Booking an appointment? Signing in preserves your selected doctor, facility, and time
              slot automatically.
            </p>
          </div>

          <div className="flex items-center justify-between border-t border-outline pt-4">
            <span className="font-sans text-body-sm text-on-surface-variant">New to ProCare?</span>
            <Link
              href="/register"
              className="inline-flex items-center gap-1 font-sans text-label-lg text-deep-teal transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span>Create Patient Account</span>
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="mx-auto flex w-full max-w-lg flex-wrap items-center justify-between gap-2 text-on-surface-variant">
        <span className="font-sans text-body-sm">© 2026 ProCare Bangladesh</span>
        <span className="font-sans text-body-sm">Educational project · fictional profiles</span>
      </div>
    </AuthShell>
  );
}
