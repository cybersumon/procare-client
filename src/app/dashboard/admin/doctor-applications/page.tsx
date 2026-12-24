"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { Stethoscope, Upload } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { StatusBadge } from "@/components/ui/status-badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { getApiErrorMessage } from "@/lib/api/client";
import { adminDoctorsApi, type AdminDoctorApplication } from "@/lib/api/doctors";
import { useAuth } from "@/lib/auth/session";
import { isOptimizableImage } from "@/lib/media";

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

/** Admin doctor photo upload — ImgBB-backed, existing image preserved on failure। */
export default function AdminDoctorApplicationsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [targetDoctorId, setTargetDoctorId] = useState<string | null>(null);

  const query = {
    limit: 50,
    status: statusFilter === "all" ? undefined : statusFilter,
    search: search.trim() || undefined,
  };

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["admin-doctor-applications", query],
    queryFn: () => adminDoctorsApi.list(query),
    enabled: user?.role === "admin",
  });

  const uploadMutation = useMutation({
    mutationFn: ({ doctorId, file }: { doctorId: string; file: File }) =>
      adminDoctorsApi.uploadAvatar(doctorId, file),
    onSuccess: () => {
      toast.success("Doctor photo updated.");
      void queryClient.invalidateQueries({ queryKey: ["admin-doctor-applications"] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
    onSettled: () => {
      setUploadingId(null);
      setTargetDoctorId(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
    },
  });

  if (user && user.role !== "admin") {
    return <ErrorState message="This page is available to administrators only." />;
  }

  const handleFileSelected = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    const doctorId = targetDoctorId;
    if (!file || !doctorId) return;

    if (!ALLOWED_TYPES.includes(file.type)) {
      toast.error("Only JPEG, PNG, and WebP images are accepted.");
      event.target.value = "";
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      toast.error("Image must be 2 MiB or smaller.");
      event.target.value = "";
      return;
    }

    setUploadingId(doctorId);
    uploadMutation.mutate({ doctorId, file });
  };

  const doctors = data?.data ?? [];

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Doctor applications</h1>
        <p className="mt-1 text-sm text-slate-600">
          Review doctor profiles and manage their public profile photos.
        </p>
      </div>

      <Card>
        <CardContent className="grid gap-4 p-4 md:grid-cols-2">
          <FormField id="admin-doctor-search" label="Search">
            <Input
              id="admin-doctor-search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Name, specialty, clinic or city"
            />
          </FormField>
          <FormField id="admin-doctor-status" label="Status">
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger id="admin-doctor-status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="approved">Approved</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
              </SelectContent>
            </Select>
          </FormField>
        </CardContent>
      </Card>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        aria-label="Choose doctor photo"
        onChange={handleFileSelected}
      />

      {isLoading ? (
        <Skeleton className="h-40 w-full" />
      ) : isError ? (
        <ErrorState message={getApiErrorMessage(error)} onRetry={() => void refetch()} />
      ) : doctors.length === 0 ? (
        <EmptyState title="No doctor applications found" />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Photo</TableHead>
              <TableHead>Doctor</TableHead>
              <TableHead>Specialty</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {doctors.map((doctor: AdminDoctorApplication) => (
              <TableRow key={doctor.id}>
                <TableCell>
                  <span className="relative flex h-12 w-12 items-center justify-center overflow-hidden rounded-full bg-surface-container">
                    {isOptimizableImage(doctor.avatarUrl) ? (
                      <Image
                        src={doctor.avatarUrl}
                        alt={doctor.name}
                        fill
                        sizes="48px"
                        className="object-cover object-top"
                      />
                    ) : (
                      <Stethoscope className="h-5 w-5 text-primary" aria-hidden="true" />
                    )}
                  </span>
                </TableCell>
                <TableCell>
                  <p className="font-medium text-slate-900">{doctor.name}</p>
                  <p className="text-xs text-slate-500">{doctor.city}</p>
                </TableCell>
                <TableCell>{doctor.specialty}</TableCell>
                <TableCell>
                  <StatusBadge status={doctor.verificationStatus} />
                </TableCell>
                <TableCell>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={uploadingId === doctor.id}
                    onClick={() => {
                      setTargetDoctorId(doctor.id);
                      fileInputRef.current?.click();
                    }}
                  >
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    {uploadingId === doctor.id ? "Uploading…" : "Upload photo"}
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
