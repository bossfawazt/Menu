import type { Metadata } from "next";
import { getI18n } from "@/i18n/server";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "تسجيل الدخول" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { d } = await getI18n();
  const sp = await searchParams;
  return (
    <>
      <h1 className="text-2xl font-bold">{d.auth.loginTitle}</h1>
      <p className="mt-1 mb-6 text-sm text-muted-foreground">{d.auth.loginSubtitle}</p>
      <LoginForm next={sp.next} linkError={sp.error === "link"} />
    </>
  );
}
