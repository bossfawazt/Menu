import "server-only";
import { cookies, headers } from "next/headers";
import { cache } from "react";
import ar from "./dictionaries/ar";
import en from "./dictionaries/en";
import { defaultLocale, dirOf, isLocale, LOCALE_COOKIE, type Locale } from "./config";

export const dictionaries = { ar, en } as const;

export const getLocale = cache(async (): Promise<Locale> => {
  const c = (await cookies()).get(LOCALE_COOKIE)?.value;
  if (isLocale(c)) return c;
  const accept = (await headers()).get("accept-language") ?? "";
  if (/^en\b/i.test(accept)) return "en";
  return defaultLocale;
});

export async function getI18n() {
  const locale = await getLocale();
  return { locale, dir: dirOf(locale), d: dictionaries[locale] };
}

/** Map a database error message (our error codes) to a localized message. */
export function errorMessage(d: (typeof dictionaries)[Locale], code: string | undefined | null) {
  if (!code) return d.common.unknownError;
  const key = code as keyof typeof d.errors;
  return d.errors[key] ?? d.common.unknownError;
}
