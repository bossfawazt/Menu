"use client";
import Link from "next/link";
import { useActionState } from "react";
import { signInAction } from "@/features/auth/actions";
import { useI18n } from "@/i18n/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { FormMessage } from "@/components/shared/form-message";

export function LoginForm({ next, linkError }: { next?: string; linkError?: boolean }) {
  const { d } = useI18n();
  const [state, action, pending] = useActionState(signInAction, null);
  return (
    <form action={action} className="space-y-4" noValidate>
      {linkError && <FormMessage>{d.auth.linkExpired}</FormMessage>}
      {state && !state.ok && <FormMessage>{state.error}</FormMessage>}
      <input type="hidden" name="next" value={next ?? ""} />
      <Field label={d.common.email} htmlFor="email" required>
        <Input id="email" name="email" type="email" autoComplete="email" inputMode="email" dir="ltr" required />
      </Field>
      <Field label={d.auth.password} htmlFor="password" required>
        <Input id="password" name="password" type="password" autoComplete="current-password" dir="ltr" required />
      </Field>
      <div className="flex justify-end">
        <Link href="/forgot-password" className="text-sm font-medium text-primary hover:underline">
          {d.auth.forgotPassword}
        </Link>
      </div>
      <Button type="submit" className="w-full" loading={pending}>
        {d.auth.signIn}
      </Button>
      <p className="text-center text-sm text-muted-foreground">
        {d.auth.noAccount}{" "}
        <Link href={`/signup${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-semibold text-primary hover:underline">
          {d.auth.createAccount}
        </Link>
      </p>
    </form>
  );
}
