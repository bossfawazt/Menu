"use client";
import { useRef, useState } from "react";
import Image from "next/image";
import { ImagePlus, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/i18n/client";
import { mediaUrl } from "@/lib/supabase/storage";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ACCEPTED_IMAGE_TYPES, uploadMenuImage, UploadError } from "./upload-image";

export function ImageInput({
  orgId,
  folder,
  value,
  onChange,
  label,
  aspect = "square",
  disabled,
}: {
  orgId: string;
  folder: "products" | "categories" | "branding" | "branches";
  value: string | null;
  onChange: (path: string | null) => void;
  label: string;
  aspect?: "square" | "wide";
  disabled?: boolean;
}) {
  const { d } = useI18n();
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const url = mediaUrl(value);

  async function onFile(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    try {
      const path = await uploadMenuImage(file, orgId, folder);
      onChange(path);
    } catch (e) {
      toast.error(e instanceof UploadError && e.message === "invalid_file" ? d.errors.invalid_file : d.common.unknownError);
    } finally {
      setBusy(false);
      if (ref.current) ref.current.value = "";
    }
  }

  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        onClick={() => ref.current?.click()}
        disabled={disabled || busy}
        className={cn(
          "relative flex shrink-0 items-center justify-center overflow-hidden rounded-xl border border-dashed border-input bg-surface-muted text-muted-foreground hover:border-primary hover:text-primary disabled:opacity-60",
          aspect === "square" ? "size-24" : "h-24 w-40",
        )}
        aria-label={label}
      >
        {url ? (
          <Image src={url} alt="" fill sizes="160px" className="object-cover" />
        ) : busy ? (
          <Loader2 className="size-6 animate-spin" aria-hidden />
        ) : (
          <ImagePlus className="size-6" aria-hidden />
        )}
        {busy && url && (
          <span className="absolute inset-0 flex items-center justify-center bg-black/40 text-white">
            <Loader2 className="size-6 animate-spin" aria-hidden />
          </span>
        )}
      </button>
      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">{label}</span>
        <div className="flex gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => ref.current?.click()} disabled={disabled || busy}>
            {url ? d.common.replace : d.common.upload}
          </Button>
          {url && (
            <Button type="button" variant="ghost" size="sm" onClick={() => onChange(null)} disabled={disabled || busy} aria-label={d.common.remove}>
              <Trash2 aria-hidden />
            </Button>
          )}
        </div>
      </div>
      <input
        ref={ref}
        type="file"
        accept={ACCEPTED_IMAGE_TYPES.join(",")}
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => onFile(e.target.files?.[0])}
      />
    </div>
  );
}
