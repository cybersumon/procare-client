import Link from "next/link";
import {
  ArrowUpRight,
  Building2,
  ClipboardCheck,
  HeartPulse,
  ShieldCheck,
  Stethoscope,
  Target,
  Users,
} from "lucide-react";

export const metadata = {
  title: "About ProCare — Our Vision, Mission & Clinical Standards",
  description:
    "ProCare connects patients with verified medical specialists and healthcare facilities through a secure, transparent booking and telemedicine platform.",
};

/** Clinical standards — platform-wide rules, not marketing claims. */
const CLINICAL_STANDARDS = [
  {
    icon: ShieldCheck,
    title: "Verified specialists only",
    description:
      "Every doctor profile is reviewed by a platform administrator before it becomes discoverable. Unverified or suspended accounts cannot accept bookings.",
  },
  {
    icon: ClipboardCheck,
    title: "Transparent pricing",
    description:
      "Consultation fees are set per slot and validated on the server. Patients see the exact amount before payment — no hidden charges.",
  },
  {
    icon: HeartPulse,
    title: "Private medical records",
    description:
      "Medical documents are stored privately, encrypted at rest, and shared only with the patient and the treating doctor for an active appointment.",
  },
  {
    icon: Stethoscope,
    title: "Clinician-led care",
    description:
      "AI guidance suggests a department and available specialists. It never diagnoses, prescribes medication, or replaces a qualified clinician.",
  },
];

/** Healthcare advisory team — fictional demo identities, clearly labelled. */
const ADVISORY_TEAM = [
  {
    name: "Dr. Farhana Rahman",
    role: "Clinical Advisor · Cardiology",
    note: "Reviews cardiology department guidance and specialist onboarding standards.",
  },
  {
    name: "Dr. Imran Hossain",
    role: "Clinical Advisor · General Medicine",
    note: "Advises on triage safety language and emergency escalation guidance.",
  },
  {
    name: "Dr. Nusrat Jahan",
    role: "Clinical Advisor · Pediatrics",
    note: "Reviews pediatric department routing and guardian consent considerations.",
  },
];

/** Partner medical centers — fictional demo facilities. */
const PARTNER_CENTERS = [
  { name: "ProCare Heart Institute", city: "Dhaka", type: "Hospital" },
  { name: "Green Valley Diagnostic Center", city: "Dhaka", type: "Diagnostic Center" },
  { name: "Chattogram Care Clinic", city: "Chattogram", type: "Clinic" },
  { name: "Sylhet Specialist Center", city: "Sylhet", type: "Clinic" },
];

export default function AboutPage() {
  return (
    <div className="flex flex-col">
      {/* Hero */}
      <section className="border-b border-outline bg-surface py-14 md:py-section-lg">
        <div className="mx-auto max-w-7xl px-4 md:px-6">
          <div className="flex flex-col gap-4">
            <span className="inline-flex w-fit items-center gap-2 rounded-full border border-mint-accent bg-soft-mint px-3 py-1 font-sans text-label-md text-deep-teal">
              <HeartPulse className="h-3.5 w-3.5" aria-hidden="true" />
              About ProCare
            </span>
            <h1 className="max-w-3xl text-balance font-display text-headline-lg-mobile text-on-surface md:text-headline-lg">
              Healthcare that is easier to find, easier to trust, and easier to book.
            </h1>
            <p className="max-w-2xl font-sans text-body-lg text-on-surface-variant">
              ProCare is a role-based healthcare booking and telemedicine platform connecting
              patients with verified medical specialists, private clinics, and diagnostic centers.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                href="/doctors"
                className="inline-flex items-center gap-2 rounded-full bg-deep-teal px-6 py-2.5 font-sans text-label-lg text-on-primary transition-colors hover:bg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                Find a specialist
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/contact"
                className="inline-flex items-center gap-2 rounded-full border border-outline bg-surface px-6 py-2.5 font-sans text-label-lg text-on-surface transition-colors hover:bg-surface-container"
              >
                Contact us
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Vision & mission */}
      <section className="bg-background py-14 md:py-section-lg">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-4 md:grid-cols-2 md:px-6">
          <article className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-6 shadow-soft">
            <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-mint-accent bg-soft-mint text-deep-teal">
              <Target className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="font-display text-title-lg text-on-surface">Our vision</h2>
            <p className="font-sans text-body-md text-on-surface-variant">
              A healthcare system where every patient can find a verified specialist, see clear
              schedules and transparent pricing, and book care without friction.
            </p>
          </article>

          <article className="flex flex-col gap-3 rounded-xl border border-outline bg-surface p-6 shadow-soft">
            <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-mint-accent bg-soft-mint text-deep-teal">
              <Users className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="font-display text-title-lg text-on-surface">Our mission</h2>
            <p className="font-sans text-body-md text-on-surface-variant">
              Give patients a trustworthy directory of specialists and facilities, give clinicians
              reliable scheduling and patient-queue tools, and give administrators the oversight
              needed to keep the platform safe.
            </p>
          </article>
        </div>
      </section>

      {/* Clinical standards */}
      <section className="border-t border-outline bg-surface py-14 md:py-section-lg">
        <div className="mx-auto max-w-7xl px-4 md:px-6">
          <div className="mb-8 flex flex-col gap-2">
            <h2 className="font-display text-headline-lg-mobile text-on-surface md:text-headline-lg">
              Core clinical standards
            </h2>
            <p className="max-w-2xl font-sans text-body-md text-on-surface-variant">
              These are platform rules enforced in code, not aspirational statements.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {CLINICAL_STANDARDS.map((standard) => {
              const Icon = standard.icon;
              return (
                <article
                  key={standard.title}
                  className="flex flex-col gap-2 rounded-xl border border-outline bg-background p-5"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-outline bg-surface text-deep-teal">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <h3 className="font-display text-title-md text-on-surface">{standard.title}</h3>
                  <p className="font-sans text-body-sm text-on-surface-variant">
                    {standard.description}
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Advisory team */}
      <section className="border-t border-outline bg-background py-14 md:py-section-lg">
        <div className="mx-auto max-w-7xl px-4 md:px-6">
          <div className="mb-8 flex flex-col gap-2">
            <h2 className="font-display text-headline-lg-mobile text-on-surface md:text-headline-lg">
              Healthcare advisory team
            </h2>
            <p className="max-w-2xl font-sans text-body-md text-on-surface-variant">
              Fictional demo identities used to illustrate the advisory structure. They are not
              real clinicians.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {ADVISORY_TEAM.map((member) => (
              <article
                key={member.name}
                className="flex flex-col gap-2 rounded-xl border border-outline bg-surface p-5 shadow-soft"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-full border border-mint-accent bg-soft-mint font-display text-title-md text-deep-teal">
                  {member.name
                    .replace("Dr. ", "")
                    .split(" ")
                    .slice(0, 2)
                    .map((part) => part[0])
                    .join("")}
                </span>
                <h3 className="font-display text-title-md text-on-surface">{member.name}</h3>
                <span className="font-sans text-label-md text-deep-teal">{member.role}</span>
                <p className="font-sans text-body-sm text-on-surface-variant">{member.note}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Partner medical centers */}
      <section className="border-t border-outline bg-surface py-14 md:py-section-lg">
        <div className="mx-auto max-w-7xl px-4 md:px-6">
          <div className="mb-8 flex flex-col gap-2">
            <h2 className="font-display text-headline-lg-mobile text-on-surface md:text-headline-lg">
              Partner medical centers
            </h2>
            <p className="max-w-2xl font-sans text-body-md text-on-surface-variant">
              Fictional demo facilities listed in the ProCare directory.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {PARTNER_CENTERS.map((center) => (
              <article
                key={center.name}
                className="flex flex-col gap-2 rounded-xl border border-outline bg-background p-5"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-outline bg-surface text-deep-teal">
                  <Building2 className="h-4 w-4" aria-hidden="true" />
                </span>
                <h3 className="font-display text-title-md text-on-surface">{center.name}</h3>
                <span className="font-sans text-body-sm text-on-surface-variant">
                  {center.type} · {center.city}
                </span>
              </article>
            ))}
          </div>
          <div className="mt-6">
            <Link
              href="/facilities"
              className="inline-flex items-center gap-2 font-sans text-label-lg text-deep-teal hover:underline"
            >
              Browse all facilities
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
