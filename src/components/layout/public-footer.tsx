import Link from "next/link";
import { HeartPulse } from "lucide-react";

export function PublicFooter() {
  return (
    <footer className="border-t border-navy-elevated bg-midnight-navy pb-8 pt-14 text-on-navy">
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <div className="grid grid-cols-1 gap-8 border-b border-navy-elevated pb-8 md:grid-cols-12">
          <div className="flex flex-col gap-4 md:col-span-4">
            <div className="flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-deep-teal text-mint-accent">
                <HeartPulse className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="font-display text-title-lg text-on-navy">ProCare</span>
            </div>
            <p className="max-w-xs text-body-sm text-navy-muted">
              ProCare connects patients with verified specialists and healthcare facilities.
              This platform does not replace emergency medical care.
            </p>
          </div>

          <div className="flex flex-col gap-2 md:col-span-2">
            <h3 className="font-sans text-label-lg text-on-navy">Platform</h3>
            <Link href="/" className="text-body-sm text-navy-muted transition-colors hover:text-mint-accent">
              Home
            </Link>
            <Link href="/doctors" className="text-body-sm text-navy-muted transition-colors hover:text-mint-accent">
              Find Doctors
            </Link>
            <Link href="/facilities" className="text-body-sm text-navy-muted transition-colors hover:text-mint-accent">
              Hospitals &amp; Clinics
            </Link>
          </div>

          <div className="flex flex-col gap-2 md:col-span-3">
            <h3 className="font-sans text-label-lg text-on-navy">Portals</h3>
            <Link href="/dashboard" className="text-body-sm text-navy-muted transition-colors hover:text-mint-accent">
              Patient Dashboard
            </Link>
            <Link href="/login" className="text-body-sm text-navy-muted transition-colors hover:text-mint-accent">
              Doctor Portal
            </Link>
            <Link href="/login" className="text-body-sm text-navy-muted transition-colors hover:text-mint-accent">
              Facility Operators
            </Link>
          </div>

          <div className="flex flex-col gap-2 md:col-span-3">
            <h3 className="font-sans text-label-lg text-on-navy">Health Disclaimer</h3>
            <p className="text-body-sm text-navy-muted">
              Information on ProCare is for general guidance only. Always consult a qualified
              healthcare professional for diagnosis and treatment.
            </p>
            <p className="text-body-sm text-navy-muted">
              Educational project: all doctor, facility and patient profiles shown here are
              fictional demo data.
            </p>
          </div>
        </div>

        <div className="flex flex-col items-start justify-between gap-3 pt-6 sm:flex-row sm:items-center">
          <span className="text-body-sm text-navy-muted">
            © ProCare · Assignment-10_CAT_0001
          </span>
          <div className="flex items-center gap-6">
            <Link href="/doctors" className="text-body-sm text-navy-muted transition-colors hover:text-mint-accent">
              Find Specialists
            </Link>
            <Link href="/facilities" className="text-body-sm text-navy-muted transition-colors hover:text-mint-accent">
              Facilities
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
