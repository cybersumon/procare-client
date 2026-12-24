import { Check, ChevronRight } from "lucide-react";

const STEPS = [
  "Doctor & Facility",
  "Date & Time",
  "Patient Details",
  "Review & Payment",
] as const;

/**
 * 4-step booking progress indicator (Stitch booking/checkout design)।
 * currentStep 1-4; আগের ধাপগুলো checkmark দেখায়, বর্তমান ধাপ highlight হয়।
 */
export function BookingProgress({ currentStep }: { currentStep: 1 | 2 | 3 | 4 }) {
  return (
    <nav aria-label="Booking progress" className="hidden items-center gap-3 lg:flex">
      {STEPS.map((label, index) => {
        const step = index + 1;
        const isDone = step < currentStep;
        const isCurrent = step === currentStep;
        return (
          <div key={label} className="flex items-center gap-3">
            {index > 0 ? <ChevronRight className="h-4 w-4 text-outline" aria-hidden="true" /> : null}
            <div
              className={`flex items-center gap-1.5 ${
                isDone || isCurrent ? "text-deep-teal" : "text-on-surface-variant"
              }`}
              aria-current={isCurrent ? "step" : undefined}
            >
              <span
                className={`flex h-6 w-6 items-center justify-center rounded-full font-sans text-label-md tabular-nums ${
                  isDone
                    ? "bg-soft-mint text-deep-teal"
                    : isCurrent
                      ? "bg-deep-teal text-on-primary"
                      : "bg-surface-container text-on-surface-variant"
                }`}
              >
                {isDone ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : step}
              </span>
              <span className="whitespace-nowrap font-sans text-label-md">{label}</span>
            </div>
          </div>
        );
      })}
    </nav>
  );
}
