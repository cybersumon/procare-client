"use client";

import { useParams } from "next/navigation";

import { AdminFacilityForm } from "@/components/admin/facility-form";

export default function AdminEditFacilityPage() {
  const params = useParams<{ facilityId: string }>();
  return <AdminFacilityForm mode="edit" facilityId={params.facilityId} />;
}
