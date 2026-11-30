export const MENU_BUCKET = "menu-media";
export const SUPPORT_BUCKET = "support-files";

/** Public URL for an object in the public menu-media bucket. */
export function mediaUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  return `${base}/storage/v1/object/public/${MENU_BUCKET}/${path.split("/").map(encodeURIComponent).join("/")}`;
}
