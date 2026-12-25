import { PatientDashboardLayout } from "@/components/patient/patient-dashboard-layout";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return <PatientDashboardLayout>{children}</PatientDashboardLayout>;
}
