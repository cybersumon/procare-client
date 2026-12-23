import Link from "next/link";
import { HeartPulse } from "lucide-react";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-10">
      <Link href="/" className="mb-6 flex items-center gap-2 text-slate-900">
        <HeartPulse className="h-6 w-6 text-teal-700" aria-hidden="true" />
        <span className="text-lg font-semibold">ProCare</span>
      </Link>
      <div className="w-full max-w-md">{children}</div>
    </div>
  );
}
