import type { Metadata } from "next";
import { getI18n } from "@/i18n/server";
import { SignupForm } from "./signup-form";

export const metadata: Metadata = { title: "إنشاء حساب" };

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { d } = await getI18n();
  const sp = await searchParams;
  return (
    <>
      <h1 className="text-2xl font-bold">{d.auth.signupTitle}</h1>
      <p className="mt-1 mb-6 text-sm text-muted-foreground">{d.auth.signupSubtitle}</p>
      <SignupForm next={sp.next} />
    </>
  );
}
