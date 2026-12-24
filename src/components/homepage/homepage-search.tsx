"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Building2, MapPin, Search } from "lucide-react";

// Design-approved location options; backend city filter is exact-match case-insensitive।
const LOCATIONS = ["Dhaka", "Chattogram", "Sylhet"] as const;

const FACILITY_TYPES = [
  { value: "all", label: "All Facilities" },
  { value: "hospital", label: "Hospitals" },
  { value: "clinic", label: "Clinics" },
  { value: "diagnostic_center", label: "Diagnostic Centers" },
] as const;

/**
 * Homepage smart search — existing public routes ও supported query params ব্যবহার করে।
 * Doctor/specialty search → /doctors?search=&city=; facility type নির্বাচন করলে → /facilities?search=&city=&type=।
 */
export function HomepageSearch() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [city, setCity] = useState("");
  const [facilityType, setFacilityType] = useState<string>("all");

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const params = new URLSearchParams();
    const trimmed = query.trim();
    if (trimmed) params.set("search", trimmed);
    if (city) params.set("city", city);

    if (facilityType !== "all") {
      params.set("type", facilityType);
      const qs = params.toString();
      router.push(`/facilities${qs ? `?${qs}` : ""}`);
      return;
    }

    const qs = params.toString();
    router.push(`/doctors${qs ? `?${qs}` : ""}`);
  };

  return (
    <div id="smart-search" className="mt-8 rounded-xl border border-outline bg-surface p-3 shadow-card">
      <form
        className="grid grid-cols-1 items-center gap-2 md:grid-cols-12"
        onSubmit={handleSubmit}
        role="search"
        aria-label="Search doctors and facilities"
      >
        <div className="px-3 py-2 md:col-span-4 md:border-r md:border-outline">
          <label className="flex flex-col gap-1">
            <span className="font-sans text-label-sm text-on-surface-variant">Doctor or specialty</span>
            <div className="flex items-center gap-2">
              <Search className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Cardiology, Dr. Farhana..."
                className="w-full border-0 bg-transparent p-0 text-body-md text-on-surface placeholder:text-secondary-text focus:outline-none focus:ring-0"
              />
            </div>
          </label>
        </div>

        <div className="px-3 py-2 md:col-span-3 md:border-r md:border-outline">
          <label className="flex flex-col gap-1">
            <span className="font-sans text-label-sm text-on-surface-variant">Location</span>
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <select
                value={city}
                onChange={(event) => setCity(event.target.value)}
                className="w-full border-0 bg-transparent p-0 text-body-md text-on-surface focus:outline-none focus:ring-0"
              >
                <option value="">All Bangladesh</option>
                {LOCATIONS.map((location) => (
                  <option key={location} value={location}>
                    {location}
                  </option>
                ))}
              </select>
            </div>
          </label>
        </div>

        <div className="px-3 py-2 md:col-span-3">
          <label className="flex flex-col gap-1">
            <span className="font-sans text-label-sm text-on-surface-variant">Healthcare facility</span>
            <div className="flex items-center gap-2">
              <Building2 className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <select
                value={facilityType}
                onChange={(event) => setFacilityType(event.target.value)}
                className="w-full border-0 bg-transparent p-0 text-body-md text-on-surface focus:outline-none focus:ring-0"
              >
                {FACILITY_TYPES.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </label>
        </div>

        <div className="md:col-span-2">
          <button
            type="submit"
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-deep-teal px-6 py-4 font-sans text-label-lg text-on-primary transition-colors hover:bg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <span>Search</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </form>
    </div>
  );
}
