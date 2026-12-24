import * as React from "react";

import { cn } from "@/lib/utils";

/** Responsive page container — consistent gutters। */
export function Container({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("mx-auto w-full max-w-6xl px-4 md:px-6", className)} {...props}>
      {children}
    </div>
  );
}

/** Section wrapper — mobile ~56px, desktop ~88px vertical spacing। */
export function Section({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLElement>) {
  return (
    <section className={cn("py-14 md:py-section-lg", className)} {...props}>
      {children}
    </section>
  );
}

/** Section heading — display font, title ও optional description। */
export function SectionHeading({
  title,
  description,
  eyebrow,
  className,
  as: Heading = "h2",
}: {
  title: string;
  description?: string;
  eyebrow?: string;
  className?: string;
  as?: "h1" | "h2" | "h3";
}) {
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      {eyebrow ? (
        <span className="text-body-sm font-semibold uppercase tracking-wide text-primary">
          {eyebrow}
        </span>
      ) : null}
      <Heading className="font-display text-headline-md text-foreground md:text-headline-lg">
        {title}
      </Heading>
      {description ? (
        <p className="max-w-2xl text-body-md text-secondary-text">{description}</p>
      ) : null}
    </div>
  );
}

/** Surface card — consistent border, radius ও shadow। */
export function SurfaceCard({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-lg border border-outline bg-surface shadow-soft",
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

/** Icon container — soft mint background, primary icon। */
export function IconContainer({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-soft-mint text-primary",
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}
