"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { Heart } from "lucide-react";

import { getApiErrorMessage } from "@/lib/api/client";
import { wishlistApi } from "@/lib/api/patient";
import { useAuth } from "@/lib/auth/session";

/**
 * Public doctor card/profile-এ Save Doctor action।
 * শুধু authenticated patient (role "user") wishlist ব্যবহার করতে পারে; অন্যদের login-এ পাঠাই।
 */
export function SaveDoctorButton({
  doctorId,
  doctorName,
  className,
}: {
  doctorId: string;
  doctorName: string;
  className?: string;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [error, setError] = useState<string | null>(null);

  const canUseWishlist = Boolean(user && user.role === "user");

  const statusQuery = useQuery({
    queryKey: ["wishlist-status", doctorId],
    queryFn: () => wishlistApi.status(doctorId),
    enabled: canUseWishlist,
    retry: false,
  });

  const isFavorite = statusQuery.data?.isFavorite ?? false;

  const toggleMutation = useMutation({
    mutationFn: () => (isFavorite ? wishlistApi.remove(doctorId) : wishlistApi.add(doctorId)),
    onSuccess: (result) => {
      queryClient.setQueryData(["wishlist-status", doctorId], {
        success: true,
        isFavorite: result.isFavorite,
      });
      void queryClient.invalidateQueries({ queryKey: ["patient-wishlist"] });
      toast.success(
        result.isFavorite
          ? `${doctorName} saved to your doctors.`
          : `${doctorName} removed from saved doctors.`,
      );
    },
    onError: (error) => {
      setError(getApiErrorMessage(error));
      toast.error(getApiErrorMessage(error));
    },
  });

  const handleClick = () => {
    setError(null);
    if (!user) {
      const next = `${window.location.pathname}${window.location.search}`;
      router.push(`/login?next=${encodeURIComponent(next)}`);
      return;
    }
    if (user.role !== "user") {
      setError("Only patient accounts can save doctors.");
      return;
    }
    if (toggleMutation.isPending) return;
    toggleMutation.mutate();
  };

  return (
    <div className="flex flex-col gap-1">
      <button
        type="button"
        onClick={handleClick}
        disabled={toggleMutation.isPending || (canUseWishlist && statusQuery.isLoading)}
        aria-pressed={isFavorite}
        aria-label={isFavorite ? `Remove ${doctorName} from saved doctors` : `Save ${doctorName}`}
        className={
          className ??
          "inline-flex items-center justify-center gap-1.5 rounded-full border border-outline bg-surface px-4 py-2 font-sans text-label-md text-on-surface transition-colors hover:bg-surface-container disabled:cursor-not-allowed disabled:opacity-60"
        }
      >
        <Heart
          className={`h-4 w-4 ${isFavorite ? "fill-error text-error" : "text-on-surface-variant"}`}
          aria-hidden="true"
        />
        <span>{isFavorite ? "Saved" : "Save Doctor"}</span>
      </button>
      {error ? (
        <p role="alert" className="font-sans text-body-sm text-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}
