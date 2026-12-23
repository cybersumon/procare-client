import Link from "next/link";
import { HeartPulse } from "lucide-react";

export function PublicFooter() {
  return (
    <footer className="mt-16 border-t border-slate-200 bg-slate-50">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 md:grid-cols-3">
        <div>
          <div className="flex items-center gap-2 text-slate-900">
            <HeartPulse className="h-5 w-5 text-teal-700" aria-hidden="true" />
            <span className="font-semibold">ProCare</span>
          </div>
          <p className="mt-3 text-sm text-slate-600">
            ProCare connects patients with verified specialists and healthcare facilities.
            This platform does not replace emergency medical care.
          </p>
        </div>
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Quick Links</h3>
          <ul className="mt-3 space-y-2 text-sm text-slate-600">
            <li><Link href="/" className="hover:text-teal-700">Home</Link></li>
            <li><Link href="/facilities" className="hover:text-teal-700">Facilities</Link></li>
            <li><Link href="/doctors" className="hover:text-teal-700">Find Specialists</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Health Disclaimer</h3>
          <p className="mt-3 text-sm text-slate-600">
            Information on ProCare is for general guidance only. Always consult a qualified
            healthcare professional for diagnosis and treatment.
          </p>
        </div>
      </div>
      <div className="border-t border-slate-200 px-4 py-4 text-center text-xs text-slate-500">
        © ProCare · Assignment-10_CAT_0001
      </div>
    </footer>
  );
}
