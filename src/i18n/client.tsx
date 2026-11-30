"use client";
import { createContext, useContext } from "react";
import type { Dictionary } from "./dictionaries/ar";
import type { Locale } from "./config";

const I18nContext = createContext<{ locale: Locale; d: Dictionary } | null>(null);

export function I18nProvider({ locale, d, children }: { locale: Locale; d: Dictionary; children: React.ReactNode }) {
  return <I18nContext.Provider value={{ locale, d }}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used within I18nProvider");
  return ctx;
}
