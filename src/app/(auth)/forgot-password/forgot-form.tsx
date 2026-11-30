"use client";
import Link from "next/link";
import { useActionState } from "react";
import { requestPasswordResetAction } from "@/features/auth/actions";
import { useI18n } from "@/i18n/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { FormMessage } from "@/components/shared/form-message";

export function ForgotForm() {
  const { d } = useI18n();
  const [state, action, pending] = useActionState(requestPasswordResetAction, null);
  return (
    <form action={action} className="space-y-4">
      {state?.ok && <FormMessage type="success">{d.auth.resetSent}</FormMessage>}
      {state && !state.ok && <FormMessage>{state.error}</FormMessage>}
      <Field label={d.common.email} htmlFor="email" required>
        <Input id="email" name="email" type="email" autoComplete="email" dir="ltr" required />
      </Field>
      <Button type="submit" className="w-full" loading={pending}>{d.auth.sendResetLink}</Button>
      <p className="text-center text-sm"><Link href="/login" className="font-semibold text-primary hover:underline">{d.auth.signIn}</Link></p>
    </form>
  );
}
