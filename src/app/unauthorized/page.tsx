import Link from "next/link";
import { ShieldAlert } from "lucide-react";

import { Button } from "@/components/ui/button";

export default function UnauthorizedPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center">
      <ShieldAlert className="h-10 w-10 text-amber-600" aria-hidden="true" />
      <h1 className="text-2xl font-semibold text-slate-900">Access denied</h1>
      <p className="max-w-md text-sm text-slate-600">
        Your account does not have permission to view this page.
      </p>
      <Button asChild>
        <Link href="/dashboard">Back to dashboard</Link>
      </Button>
    </div>
  );
}
