"use client";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { QrImage } from "@/features/tables/qr-image";

export function PrintButton({ label }: { label: string }) {
  return <Button onClick={() => window.print()}><Printer aria-hidden />{label}</Button>;
}
export function QrSvg({ value }: { value: string }) {
  return <QrImage value={value} size={170} />;
}
