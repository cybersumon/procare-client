import type { HomepageStatistics as HomepageStatisticsData } from "@/lib/api/homepage";

const STAT_ITEMS: Array<{
  key: keyof HomepageStatisticsData;
  label: string;
}> = [
  { key: "eligibleDoctors", label: "Verified Doctors" },
  { key: "activeFacilities", label: "Active Facilities" },
  { key: "specialties", label: "Specialties" },
  { key: "completedAppointments", label: "Completed Appointments" },
];

/** Actual API statistics — zero values সঠিকভাবে দেখায়; কোনো fabricated metric নেই। */
export function HomepageStatistics({ statistics }: { statistics: HomepageStatisticsData }) {
  return (
    <dl className="grid w-full max-w-xl grid-cols-2 gap-4 border-t border-outline pt-4 sm:grid-cols-4">
      {STAT_ITEMS.map((item) => {
        const raw = statistics[item.key];
        const value = typeof raw === "number" && Number.isFinite(raw) ? raw : 0;
        return (
          <div key={item.key} className="flex flex-col">
            <dt className="order-2 font-sans text-body-sm text-on-surface-variant">{item.label}</dt>
            <dd className="order-1 font-display text-headline-md tabular-nums text-on-surface">
              {value.toLocaleString("en-US")}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
