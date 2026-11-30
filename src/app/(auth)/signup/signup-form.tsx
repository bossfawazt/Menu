"use client";
import Link from "next/link";
import { useActionState, useTransition } from "react";
import { MailCheck } from "lucide-react";
import { toast } from "sonner";
import { resendConfirmationAction, signUpAction } from "@/features/auth/actions";
import { useI18n } from "@/i18n/client";
import { fmt } from "@/i18n/config";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { FormMessage } from "@/components/shared/form-message";

export function SignupForm({ next }: { next?: string }) {
  const { d } = useI18n();
  const [state, action, pending] = useActionState(signUpAction, null);
  const [resending, startResend] = useTransition();

  if (state?.ok) {
    return (
      <div className="rounded-xl border border-border bg-surface p-6 text-center" data-testid="check-email">
        <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-full bg-primary-soft text-primary">
          <MailCheck className="size-6" aria-hidden />
        </div>
        <h2 className="text-lg font-bold">{d.auth.checkEmailTitle}</h2>
        <p className="mt-2 text-sm text-muted-foreground">{fmt(d.auth.checkEmailBody, { email: state.data.email })}</p>
        <Button
          variant="outline"
          className="mt-5"
          loading={resending}
          onClick={() =>
            startResend(async () => {
              const r = await resendConfirmationAction(state.data.email);
              if (r.ok) toast.success(d.auth.resent);
              else toast.error(r.error);
            })
          }
        >
          {d.auth.resend}
        </Button>
      </div>
    );
  }

  const fe = state && !state.ok ? state.fieldErrors : undefined;
  return (
    <form action={action} className="space-y-4" noValidate>
      {state && !state.ok && !fe && <FormMessage>{state.error}</FormMessage>}
      <input type="hidden" name="next" value={next ?? ""} />
      <Field label={d.auth.fullName} htmlFor="fullName" required error={fe?.fullName}>
        <Input id="fullName" name="fullName" autoComplete="name" required aria-invalid={!!fe?.fullName} />
      </Field>
      <Field label={d.common.email} htmlFor="email" required error={fe?.email}>
        <Input id="email" name="email" type="email" autoComplete="email" inputMode="email" dir="ltr" required aria-invalid={!!fe?.email} />
      </Field>
      <Field label={d.auth.password} htmlFor="password" required hint={d.auth.passwordHint} error={fe?.password}>
        <Input id="password" name="password" type="password" autoComplete="new-password" minLength={8} dir="ltr" required aria-invalid={!!fe?.password} />
      </Field>
      <Button type="submit" className="w-full" loading={pending}>
        {d.auth.createAccount}
      </Button>
      <p className="text-center text-xs text-muted-foreground">
        {d.auth.acceptTerms}{" "}
        <Link href="/terms" className="underline">{d.auth.terms}</Link> {d.auth.and}{" "}
        <Link href="/privacy" className="underline">{d.auth.privacy}</Link>
      </p>
      <p className="text-center text-sm text-muted-foreground">
        {d.auth.haveAccount}{" "}
        <Link href="/login" className="font-semibold text-primary hover:underline">{d.auth.signIn}</Link>
      </p>
    </form>
  );
}
