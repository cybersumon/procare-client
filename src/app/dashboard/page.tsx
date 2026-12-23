"use client";

import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/lib/auth/session";
import { ROLE_LABELS } from "@/lib/auth/roles";

export default function DashboardPage() {
  const { user } = useAuth();
  if (!user) return null;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Welcome, {user.name}</h1>
        <p className="mt-1 text-sm text-slate-600">
          Signed in as {ROLE_LABELS[user.role]}. Use the navigation to manage your ProCare activity.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Dashboard modules</CardTitle>
          <CardDescription>
            Feature modules are being connected to the ProCare API. Pending items are marked below.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 text-sm text-slate-700">
          {user.role === "operator" ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 p-3">
              <span>Facility dashboard, change requests and analytics</span>
              <Button asChild size="sm">
                <Link href="/dashboard/operator/facilities">Open facilities</Link>
              </Button>
            </div>
          ) : null}
          {user.role === "admin" ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 p-3">
              <span>Facility management, operator/doctor assignment and change requests</span>
              <Button asChild size="sm">
                <Link href="/dashboard/admin/facilities">Open facility management</Link>
              </Button>
            </div>
          ) : null}
          <p className="text-slate-500">
            Appointments, schedules, consultations and profile modules are pending implementation.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
