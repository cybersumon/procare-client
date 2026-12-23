import Link from "next/link";
import { CalendarCheck, HeartPulse, Search, ShieldCheck } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const STEPS = [
  { icon: Search, title: "Find care", description: "Search verified specialists and healthcare facilities." },
  { icon: CalendarCheck, title: "Choose a slot", description: "Pick an available time that fits your schedule." },
  { icon: ShieldCheck, title: "Confirm booking", description: "Complete secure payment to confirm your appointment." },
];

export default function HomePage() {
  return (
    <div>
      <section className="border-b border-slate-200 bg-linear-to-b from-teal-50 to-white">
        <div className="mx-auto max-w-6xl px-4 py-16 text-center md:py-24">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-teal-100">
            <HeartPulse className="h-6 w-6 text-teal-700" aria-hidden="true" />
          </div>
          <h1 className="mx-auto max-w-2xl text-3xl font-bold tracking-tight text-slate-900 md:text-5xl">
            Healthcare appointments, made simple
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-base text-slate-600">
            ProCare helps you find verified specialists and clinics, view available slots, and
            book appointments online.
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Button asChild size="lg">
              <Link href="/facilities">Browse facilities</Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href="/doctors">Find specialists</Link>
            </Button>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14">
        <h2 className="text-center text-2xl font-semibold text-slate-900">How it works</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {STEPS.map((step) => (
            <Card key={step.title}>
              <CardHeader>
                <step.icon className="h-6 w-6 text-teal-700" aria-hidden="true" />
                <CardTitle>{step.title}</CardTitle>
                <CardDescription>{step.description}</CardDescription>
              </CardHeader>
              <CardContent />
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
