"use client";
import { ThemeProvider } from "next-themes";
import { Toaster } from "sonner";
import { I18nProvider } from "@/i18n/client";
import type { Dictionary } from "@/i18n/dictionaries/ar";
import type { Locale } from "@/i18n/config";

export function AppProviders({ locale, d, children }: { locale: Locale; d: Dictionary; children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem disableTransitionOnChange>
      <I18nProvider locale={locale} d={d}>
        {children}
        <Toaster position="top-center" richColors dir={locale === "ar" ? "rtl" : "ltr"} closeButton />
      </I18nProvider>
    </ThemeProvider>
  );
}
