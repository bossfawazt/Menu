import { Almarai, Cairo, Tajawal } from "next/font/google";

export const tajawal = Tajawal({ subsets: ["arabic", "latin"], weight: ["400", "500", "700", "800"], variable: "--font-tajawal", display: "swap" });
export const cairo = Cairo({ subsets: ["arabic", "latin"], weight: ["400", "600", "700"], variable: "--font-cairo", display: "swap" });
export const almarai = Almarai({ subsets: ["arabic"], weight: ["400", "700", "800"], variable: "--font-almarai", display: "swap" });

export const fontVar: Record<string, string> = {
  ibm_plex: "var(--font-plex)",
  tajawal: "var(--font-tajawal)",
  cairo: "var(--font-cairo)",
  almarai: "var(--font-almarai)",
};
export const fontClasses = `${tajawal.variable} ${cairo.variable} ${almarai.variable}`;
