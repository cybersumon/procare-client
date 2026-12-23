import Link from "next/link";
import { HeartPulse } from "lucide-react";

export function PublicFooter() {
  return (
    <footer className="mt-16 border-t border-outline bg-surface">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 md:grid-cols-3 md:px-6">
        <div>
          <div className="flex items-center gap-2 text-foreground">
            <span className="flex h-9 w-9 items-center justify-center rounded-md bg-soft-mint">
              <HeartPulse className="h-5 w-5 text-primary" aria-hidden="true" />
            </span>
            <span className="font-display text-title-lg">ProCare</span>
          </div>
          <p className="mt-3 text-body-sm text-secondary-text">
            ProCare connects patients with verified specialists and healthcare facilities.
            This platform does not replace emergency medical care.
          </p>
        </div>
        <div>
          <h3 className="font-display text-title-md text-foreground">Quick Links</h3>
          <ul className="mt-3 space-y-2 text-body-sm text-secondary-text">
            <li><Link href="/" className="transition-colors hover:text-primary">Home</Link></li>
            <li><Link href="/facilities" className="transition-colors hover:text-primary">Facilities</Link></li>
            <li><Link href="/doctors" className="transition-colors hover:text-primary">Find Specialists</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="font-display text-title-md text-foreground">Health Disclaimer</h3>
          <p className="mt-3 text-body-sm text-secondary-text">
            Information on ProCare is for general guidance only. Always consult a qualified
            healthcare professional for diagnosis and treatment.
          </p>
        </div>
      </div>
      <div className="border-t border-outline px-4 py-4 text-center text-xs text-secondary-text">
        © ProCare · Assignment-10_CAT_0001
      </div>
    </footer>
  );
}
