"use client";
import { useActionState } from "react";
import { updatePasswordAction } from "@/features/auth/actions";
import { useI18n } from "@/i18n/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { FormMessage } from "@/components/shared/form-message";

export function ResetForm() {
  const { d } = useI18n();
  const [state, action, pending] = useActionState(updatePasswordAction, null);
  return (
    <form action={action} className="space-y-4">
      {state && !state.ok && <FormMessage>{state.error}</FormMessage>}
      <Field label={d.auth.newPassword} htmlFor="password" required hint={d.auth.passwordHint}>
        <Input id="password" name="password" type="password" autoComplete="new-password" minLength={8} dir="ltr" required />
      </Field>
      <Button type="submit" className="w-full" loading={pending}>{d.auth.updatePassword}</Button>
    </form>
  );
}
