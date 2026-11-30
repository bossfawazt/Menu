"use client";
import imageCompression from "browser-image-compression";
import { createClient } from "@/lib/supabase/client";
import { MENU_BUCKET } from "@/lib/supabase/storage";

export const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"];
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export class UploadError extends Error {}

/**
 * Validates, compresses (max 1600px, WebP) and uploads an image to "<orgId>/<folder>/<uuid>.webp".
 * Storage RLS only allows writes into the caller's own organization folder.
 */
export async function uploadMenuImage(file: File, orgId: string, folder: "products" | "categories" | "branding" | "branches") {
  if (!ACCEPTED_IMAGE_TYPES.includes(file.type) || file.size > 15 * 1024 * 1024) {
    throw new UploadError("invalid_file");
  }
  const compressed = await imageCompression(file, {
    maxSizeMB: 0.6,
    maxWidthOrHeight: folder === "branding" ? 2000 : 1600,
    fileType: "image/webp",
    initialQuality: 0.82,
    useWebWorker: true,
  });
  if (compressed.size > MAX_UPLOAD_BYTES) throw new UploadError("invalid_file");
  const path = `${orgId}/${folder}/${crypto.randomUUID()}.webp`;
  const supabase = createClient();
  const { error } = await supabase.storage.from(MENU_BUCKET).upload(path, compressed, {
    contentType: "image/webp",
    cacheControl: "31536000",
    upsert: false,
  });
  if (error) throw new UploadError(error.message);
  return path;
}

export async function removeMenuImage(path: string | null | undefined) {
  if (!path) return;
  await createClient().storage.from(MENU_BUCKET).remove([path]);
}
