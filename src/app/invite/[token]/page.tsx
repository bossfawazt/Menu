import Link from "next/link";
import { notFound } from "next/navigation";
import { MailCheck } from "lucide-react";
import { createAnonClient } from "@/lib/supabase/server";
import { getI18n } from "@/i18n/server";
import { fmt } from "@/i18n/config";
import { getUser } from "@/server/auth";
import { Logo } from "@/components/shared/logo";
import { Button } from "@/components/ui/button";
import { FormMessage } from "@/components/shared/form-message";
import { AcceptButton } from "./accept-button";

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[0-9a-f]{48}$/.test(token)) notFound();
  const { d } = await getI18n();
  const supabase = await createAnonClient();
  const { data } = await supabase.rpc("get_invitation", { p_token: token });
  const inv = data as { org_name: string; role_key: string; email: string; valid: boolean } | null;
  if (!inv) notFound();
  const user = await getUser();
  const role = d.roles[inv.role_key as keyof typeof d.roles] ?? inv.role_key;
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 p-6">
      <Logo />
      <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-6 text-center shadow-card">
        <MailCheck className="mx-auto mb-3 size-10 text-primary" aria-hidden />
        <h1 className="text-xl font-bold">{d.staff.acceptTitle}</h1>
        <p className="mt-2 text-muted-foreground">{fmt(d.staff.acceptBody, { org: inv.org_name, role })}</p>
        {!inv.valid ? <FormMessage className="mt-4">{d.errors.invitation_invalid}</FormMessage>
          : !user ? (
            <div className="mt-5 space-y-2">
              <p className="text-sm">{fmt(d.staff.loginToAccept, { email: inv.email })}</p>
              <div className="flex gap-2">
                <Button asChild className="flex-1"><Link href={`/login?next=/invite/${token}`}>{d.auth.signIn}</Link></Button>
                <Button asChild variant="outline" className="flex-1"><Link href={`/signup?next=/invite/${token}`}>{d.auth.createAccount}</Link></Button>
              </div>
            </div>
          ) : <AcceptButton token={token} label={d.staff.acceptCta} />}
      </div>
    </main>
  );
}
