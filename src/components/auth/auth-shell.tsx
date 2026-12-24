import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, HeartPulse, type LucideIcon } from "lucide-react";

export interface AuthShellProps {
  imageSrc: string;
  imageAlt: string;
  badgeIcon: LucideIcon;
  badgeText: string;
  heading: string;
  description: string;
  asideExtra: React.ReactNode;
  mobileAction: { href: string; label: string };
  children: React.ReactNode;
}

/**
 * Shared authentication shell — Stitch desktop split layout (5/7 columns) ও
 * mobile compact pill header। Login ও Register উভয় route একই responsive shell ব্যবহার করে।
 */
export function AuthShell({
  imageSrc,
  imageAlt,
  badgeIcon: BadgeIcon,
  badgeText,
  heading,
  description,
  asideExtra,
  mobileAction,
  children,
}: AuthShellProps) {
  return (
    <div className="min-h-screen bg-background text-on-background">
      {/* Mobile compact header */}
      <header className="sticky top-0 z-40 px-4 pt-4 lg:hidden">
        <div className="flex items-center justify-between rounded-full border border-outline bg-surface/95 px-4 py-2 shadow-soft backdrop-blur-md">
          <Link href="/" className="flex items-center gap-2" aria-label="ProCare home">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-deep-teal text-on-primary">
              <HeartPulse className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="font-display text-title-md text-on-surface">ProCare</span>
          </Link>
          <Link
            href={mobileAction.href}
            className="rounded-full px-2 py-1.5 font-sans text-label-md text-deep-teal transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {mobileAction.label}
          </Link>
        </div>
      </header>

      <div className="grid min-h-screen grid-cols-1 lg:grid-cols-12">
        {/* Desktop editorial visual panel */}
        <aside className="relative hidden overflow-hidden bg-midnight-navy p-8 text-on-navy lg:col-span-5 lg:flex lg:flex-col lg:justify-between">
          <Image
            src={imageSrc}
            alt={imageAlt}
            fill
            priority
            sizes="(min-width: 1024px) 42vw, 100vw"
            className="object-cover"
          />
          <div
            className="absolute inset-0 bg-linear-to-b from-midnight-navy/80 via-midnight-navy/60 to-midnight-navy/95"
            aria-hidden="true"
          />

          <div className="relative z-10 flex items-center justify-between">
            <Link href="/" className="flex items-center gap-2" aria-label="ProCare home">
              <span className="flex h-10 w-10 items-center justify-center rounded-full border border-mint-accent/30 bg-deep-teal text-on-primary">
                <HeartPulse className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="font-display text-title-lg text-on-navy">ProCare</span>
            </Link>
            <Link
              href="/"
              className="inline-flex items-center gap-1 rounded-full border border-on-navy/15 bg-navy-elevated/90 px-4 py-2 font-sans text-label-md text-on-navy transition-colors hover:bg-navy-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back to Home</span>
            </Link>
          </div>

          <div className="relative z-10 flex max-w-md flex-col gap-6">
            <div className="inline-flex items-center gap-2 self-start rounded-full border border-mint-accent/25 bg-navy-elevated/90 px-4 py-1.5">
              <BadgeIcon className="h-4 w-4 text-mint-accent" aria-hidden="true" />
              <span className="font-sans text-label-md text-mint-accent">{badgeText}</span>
            </div>

            <h2 className="text-balance font-display text-headline-lg text-on-navy">{heading}</h2>

            <p className="text-pretty font-sans text-body-md text-navy-muted">{description}</p>

            {asideExtra}
          </div>
        </aside>

        {/* Authentication panel */}
        <main className="flex min-w-0 flex-col justify-between bg-background px-4 py-6 sm:px-6 lg:col-span-7 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
