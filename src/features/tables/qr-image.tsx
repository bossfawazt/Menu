"use client";
import { useEffect, useState } from "react";
import QRCode from "qrcode";

export function qrUrl(token: string) {
  const base = process.env.NEXT_PUBLIC_SITE_URL ?? (typeof window !== "undefined" ? window.location.origin : "");
  return `${base}/q/${token}`;
}

export function QrImage({ value, size = 160, className }: { value: string; size?: number; className?: string }) {
  const [svg, setSvg] = useState<string>("");
  useEffect(() => {
    QRCode.toString(value, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#064E3B", light: "#FFFFFF" } })
      .then(setSvg)
      .catch(() => setSvg(""));
  }, [value]);
  // SVG is generated locally by the qrcode library from our own URL (no user HTML).
  return <div className={className} style={{ width: size, height: size }} role="img" aria-label={value} dangerouslySetInnerHTML={{ __html: svg }} />;
}

export async function downloadQr(value: string, filename: string, format: "png" | "svg") {
  let href: string;
  if (format === "svg") {
    const svg = await QRCode.toString(value, { type: "svg", margin: 2, errorCorrectionLevel: "M" });
    href = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  } else {
    href = await QRCode.toDataURL(value, { width: 1024, margin: 2, errorCorrectionLevel: "M" });
  }
  const a = document.createElement("a");
  a.href = href;
  a.download = `${filename}.${format}`;
  a.click();
  if (format === "svg") setTimeout(() => URL.revokeObjectURL(href), 1000);
}
