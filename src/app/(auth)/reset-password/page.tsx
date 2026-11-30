import { redirect } from "next/navigation";
import { getI18n } from "@/i18n/server";
import { getUser } from "@/server/auth";
import { ResetForm } from "./reset-form";

export default async function ResetPasswordPage() {
  const user = await getUser();
  if (!user) redirect("/login?error=link");
  const { d } = await getI18n();
  return (
    <>
      <h1 className="mb-6 text-2xl font-bold">{d.auth.newPasswordTitle}</h1>
      <ResetForm />
    </>
  );
}
