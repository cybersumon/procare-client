import Link from "next/link";
import { HeartPulse } from "lucide-react";

/** Social links — modern X logo সহ inline SVG, কোনো external asset নির্ভরতা নেই। */
const SOCIAL_LINKS = [
  {
    label: "ProCare on X",
    href: "https://x.com/procarehealth",
    icon: (
      <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
      </svg>
    ),
  },
  {
    label: "ProCare on Facebook",
    href: "https://facebook.com/procarehealth",
    icon: (
      <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">
        <path d="M22 12.06C22 6.5 17.52 2 12 2S2 6.5 2 12.06c0 5.02 3.66 9.18 8.44 9.94v-7.03H7.9v-2.91h2.54V9.85c0-2.52 1.49-3.91 3.77-3.91 1.09 0 2.24.2 2.24.2v2.46h-1.26c-1.24 0-1.63.78-1.63 1.57v1.89h2.78l-.45 2.91h-2.33V22c4.78-.76 8.44-4.92 8.44-9.94z" />
      </svg>
    ),
  },
  {
    label: "ProCare on LinkedIn",
    href: "https://linkedin.com/company/procarehealth",
    icon: (
      <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">
        <path d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.34V9h3.42v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13zM7.12 20.45H3.55V9h3.57v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.72v20.56C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.72V1.72C24 .77 23.2 0 22.22 0z" />
      </svg>
    ),
  },
];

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
            <div className="flex items-center gap-2">
              {SOCIAL_LINKS.map((social) => (
                <a
                  key={social.label}
                  href={social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={social.label}
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-navy-elevated bg-navy-elevated text-navy-muted transition-colors hover:border-mint-accent hover:text-mint-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint-accent"
                >
                  {social.icon}
                </a>
              ))}
            </div>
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
            <Link href="/about" className="text-body-sm text-navy-muted transition-colors hover:text-mint-accent">
              About Us
            </Link>
            <Link href="/contact" className="text-body-sm text-navy-muted transition-colors hover:text-mint-accent">
              Contact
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
            <Link href="/dashboard/ai-assistant" className="text-body-sm text-navy-muted transition-colors hover:text-mint-accent">
              AI Health Assistant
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
            <Link href="/contact" className="text-body-sm text-navy-muted transition-colors hover:text-mint-accent">
              Support
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
