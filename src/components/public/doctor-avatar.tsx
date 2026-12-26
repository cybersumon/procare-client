import Image from "next/image";

import { isOptimizableImage } from "@/lib/media";
import { cn } from "@/lib/utils";

/** নাম থেকে initials — avatar না থাকলে placeholder-এ দেখাই। */
function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "DR";
  // "Dr." উপাধি বাদ দিই যাতে initials অর্থবহ হয়।
  const meaningful = parts.filter((part) => !/^dr\.?$/i.test(part));
  const source = meaningful.length > 0 ? meaningful : parts;
  return source
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

/**
 * Doctor avatar — প্রকৃত avatar থাকলে Next Image, নাহলে initials সহ placeholder।
 * খালি ধূসর বাক্সের বদলে ব্র্যান্ড-সামঞ্জস্যপূর্ণ fallback দেখায়।
 */
export function DoctorAvatar({
  name,
  avatarUrl,
  sizes,
  priority = false,
  className,
  initialsClassName,
}: {
  name: string;
  avatarUrl?: string | null;
  sizes: string;
  priority?: boolean;
  className?: string;
  initialsClassName?: string;
}) {
  if (isOptimizableImage(avatarUrl)) {
    return (
      <Image
        src={avatarUrl}
        alt={name}
        fill
        priority={priority}
        sizes={sizes}
        className={cn("object-cover object-top", className)}
      />
    );
  }

  return (
    <div
      className="flex h-full w-full items-center justify-center bg-linear-to-br from-soft-mint via-surface-container to-mint-accent/40"
      aria-hidden="true"
    >
      <span
        className={cn(
          "font-display text-headline-lg tracking-tight text-deep-teal",
          initialsClassName,
        )}
      >
        {initialsOf(name)}
      </span>
    </div>
  );
}
