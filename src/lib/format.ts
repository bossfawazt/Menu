import type { Locale } from "@/i18n/config";

const intlLocale = (l: Locale) => (l === "ar" ? "ar-SA-u-nu-latn" : "en-SA");

/** Money is always integer minor units (halalas). */
export function formatMoney(minor: number, currency = "SAR", locale: Locale = "ar") {
  return new Intl.NumberFormat(intlLocale(locale), {
    style: "currency",
    currency,
    minimumFractionDigits: minor % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(minor / 100);
}

export function formatNumber(n: number, locale: Locale = "ar") {
  return new Intl.NumberFormat(intlLocale(locale)).format(n);
}

export function formatDateTime(iso: string | Date, locale: Locale = "ar", timeZone = "Asia/Riyadh") {
  return new Intl.DateTimeFormat(intlLocale(locale), {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone,
  }).format(new Date(iso));
}

export function formatDate(iso: string | Date, locale: Locale = "ar", timeZone = "Asia/Riyadh") {
  return new Intl.DateTimeFormat(intlLocale(locale), { dateStyle: "medium", timeZone }).format(new Date(iso));
}

export function formatTime(iso: string | Date, locale: Locale = "ar", timeZone = "Asia/Riyadh") {
  return new Intl.DateTimeFormat(intlLocale(locale), { timeStyle: "short", timeZone }).format(new Date(iso));
}

/** Parse a user-entered decimal amount ("12.5") into minor units without floating point drift. */
export function toMinor(input: string | number): number | null {
  const s = String(input).trim().replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).replace(",", ".");
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(s)) return null;
  const [whole, frac = ""] = s.split(".");
  return Number(whole) * 100 + Number(frac.padEnd(2, "0"));
}

export function fromMinor(minor: number | null | undefined): string {
  if (minor == null) return "";
  const whole = Math.floor(minor / 100);
  const frac = minor % 100;
  return frac === 0 ? String(whole) : `${whole}.${String(frac).padStart(2, "0")}`;
}

export function pick<T extends { name_ar: string; name_en?: string | null }>(row: T, locale: Locale) {
  return locale === "en" && row.name_en ? row.name_en : row.name_ar;
}

export function pickText(ar: string | null | undefined, en: string | null | undefined, locale: Locale) {
  return (locale === "en" ? en || ar : ar || en) ?? "";
}
