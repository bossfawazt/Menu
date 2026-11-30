"use client";
import imageCompression from "browser-image-compression";
import { createClient } from "@/lib/supabase/client";
import { SUPPORT_BUCKET } from "@/lib/supabase/storage";

/** Uploads a support attachment into the private bucket under "<orgId>/support/<uuid>.<ext>". */
export async function uploadSupportFile(file: File, orgId: string) {
  const ok = ["image/jpeg", "image/png", "image/webp", "application/pdf"].includes(file.type) && file.size <= 10 * 1024 * 1024;
  if (!ok) throw new Error("invalid_file");
  let body: Blob = file;
  let ext = file.type === "application/pdf" ? "pdf" : "webp";
  if (file.type !== "application/pdf") {
    body = await imageCompression(file, { maxSizeMB: 1, maxWidthOrHeight: 2000, fileType: "image/webp" });
  } else if (file.size > 5 * 1024 * 1024) throw new Error("invalid_file");
  if (ext === "webp" && body.type !== "image/webp") ext = "png";
  const path = `${orgId}/support/${crypto.randomUUID()}.${ext}`;
  const { error } = await createClient().storage.from(SUPPORT_BUCKET).upload(path, body, { contentType: ext === "pdf" ? "application/pdf" : `image/${ext}` });
  if (error) throw new Error(error.message);
  return path;
}
