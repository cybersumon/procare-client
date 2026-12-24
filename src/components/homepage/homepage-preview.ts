import type { HomepageData } from "@/lib/api/homepage";

/** Fixture record চেনার একমাত্র উপায় — preview ID prefix। */
export function isPreviewRecord(id: string): boolean {
  return id.startsWith("preview-");
}

/**
 * Development-only populated preview loader।
 * `NODE_ENV === "development"` না হলে সবসময় null — production-এ fixture module import হয় না।
 */
export async function loadHomepagePreview(
  previewParam: string | null,
): Promise<HomepageData | null> {
  if (process.env.NODE_ENV !== "development") return null;
  if (previewParam !== "populated") return null;

  const fixture = await import("./__fixtures__/homepage-preview");
  return fixture.HOMEPAGE_PREVIEW_DATA;
}
