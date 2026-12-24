import { Skeleton } from "@/components/ui/states";

/** Homepage loading skeleton — hero, search ও featured sections-এর layout shift কমায়। */
export function HomepageLoadingState() {
  return (
    <div aria-busy="true" aria-label="Loading homepage content">
      <section className="bg-linear-to-b from-soft-mint/60 via-background to-background pb-14 pt-8 md:pb-section-lg">
        <div className="mx-auto max-w-7xl px-4 md:px-6">
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
            <div className="flex flex-col gap-4 lg:col-span-6">
              <Skeleton className="h-7 w-56 rounded-full" />
              <Skeleton className="h-24 w-full max-w-xl" />
              <Skeleton className="h-16 w-full max-w-lg" />
              <div className="flex gap-3">
                <Skeleton className="h-12 w-40 rounded-full" />
                <Skeleton className="h-12 w-40 rounded-full" />
              </div>
            </div>
            <div className="lg:col-span-6">
              <Skeleton className="h-120 w-full rounded-xl" />
            </div>
          </div>
          <Skeleton className="mt-8 h-24 w-full rounded-xl" />
        </div>
      </section>

      <section className="border-y border-outline bg-surface py-14 md:py-section-lg">
        <div className="mx-auto max-w-7xl px-4 md:px-6">
          <Skeleton className="mb-6 h-10 w-64" />
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <Skeleton key={index} className="h-96 w-full rounded-xl" />
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
