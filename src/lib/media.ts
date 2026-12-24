/**
 * Next.js image optimization শুধু অনুমোদিত ImgBB host-এর জন্য (next.config remotePatterns)।
 * অন্য যেকোনো URL বা null হলে fallback icon/placeholder দেখানো হয়।
 */
export function isOptimizableImage(url: string | null | undefined): url is string {
  return typeof url === "string" && url.startsWith("https://i.ibb.co/");
}

/** Facility type → human-readable label (hospital/clinic/diagnostic_center)। */
export function getFacilityTypeLabel(type: string): string {
  if (type === "hospital") return "Hospital";
  if (type === "clinic") return "Clinic";
  if (type === "diagnostic_center") return "Diagnostic Center";
  return type;
}
