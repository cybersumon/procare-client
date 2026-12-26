import { Quote, Star } from "lucide-react";

import type { HomepageTestimonial } from "@/lib/api/homepage";

/**
 * Public testimonials — backend শুধু id, rating, feedback, createdAt, doctorName, doctorSpecialty দেয়।
 * Patient identity নেই; empty হলে section সম্পূর্ণ hide করা হয়।
 */
export function HomepageTestimonials({ testimonials }: { testimonials: HomepageTestimonial[] }) {
  if (testimonials.length === 0) return null;

  return (
    <section className="bg-surface py-14 md:py-section-lg">
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <div className="mb-8 flex flex-col gap-1">
          <h2 className="font-display text-headline-lg-mobile text-on-surface md:text-headline-lg">
            Patient Feedback
          </h2>
          <p className="text-body-md text-on-surface-variant">
            Reviews shared by patients for verified specialists.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {testimonials.map((item) => (
            <figure
              key={item.id}
              className="flex h-full flex-col justify-between gap-4 rounded-xl border border-outline bg-background p-6"
            >
              <div className="flex flex-col gap-3">
                <Quote className="h-6 w-6 text-primary" aria-hidden="true" />
                <blockquote className="text-body-md text-on-surface">{item.feedback}</blockquote>
              </div>
              <figcaption className="flex flex-col gap-1 border-t border-outline pt-4">
                <span className="inline-flex items-center gap-1 font-sans text-label-md tabular-nums text-on-surface">
                  <Star className="h-3.5 w-3.5 text-warning" aria-hidden="true" />
                  {item.rating.toFixed(1)}
                </span>
                <span className="font-sans text-label-md text-primary">{item.doctorName}</span>
                <span className="text-body-sm text-on-surface-variant">{item.doctorSpecialty}</span>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
