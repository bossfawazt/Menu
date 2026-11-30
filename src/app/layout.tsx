import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans_Arabic } from "next/font/google";
import { getI18n } from "@/i18n/server";
import { AppProviders } from "@/components/providers/app-providers";
import "./globals.css";

const plex = IBM_Plex_Sans_Arabic({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plex",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: { default: "MenusaaS — منيو رقمي وإدارة طلبات المطاعم", template: "%s | MenusaaS" },
  description: "منصة المنيو الرقمي وإدارة طلبات المطاعم والمقاهي في السعودية والخليج.",
  icons: { icon: "/icon.svg" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F8FAFC" },
    { media: "(prefers-color-scheme: dark)", color: "#0B1220" },
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { locale, dir, d } = await getI18n();
  return (
    <html lang={locale} dir={dir} className={plex.variable} suppressHydrationWarning>
      <body className="min-h-dvh">
        <AppProviders locale={locale} d={d}>
          {children}
        </AppProviders>
      </body>
    </html>
  );
}
