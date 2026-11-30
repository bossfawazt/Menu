import { getI18n } from "@/i18n/server";
import { ForgotForm } from "./forgot-form";

export default async function ForgotPasswordPage() {
  const { d } = await getI18n();
  return (
    <>
      <h1 className="text-2xl font-bold">{d.auth.resetTitle}</h1>
      <p className="mt-1 mb-6 text-sm text-muted-foreground">{d.auth.resetSubtitle}</p>
      <ForgotForm />
    </>
  );
}
