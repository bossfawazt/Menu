"use client";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { Check, Coffee, Croissant, CupSoda, IceCreamCone, Loader2, Store, Truck, UtensilsCrossed, X } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/i18n/client";
import { fmt } from "@/i18n/config";
import { formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { FormMessage } from "@/components/shared/form-message";
import { checkSlugAction, createOrganizationAction, setOrgLogoAction, type OnboardingInput } from "@/features/onboarding/actions";
import { uploadMenuImage } from "@/features/uploads/upload-image";

type Plan = {
  code: string; name_ar: string; name_en: string; description_ar: string | null; description_en: string | null;
  price_monthly_minor: number; price_yearly_minor: number; max_branches: number | null; max_products: number | null;
  trial_days: number; is_default_free: boolean; features: string[];
};

const types = [
  { key: "restaurant", icon: UtensilsCrossed }, { key: "cafe", icon: Coffee }, { key: "bakery", icon: Croissant },
  { key: "sweets", icon: IceCreamCone }, { key: "juices", icon: CupSoda }, { key: "food_truck", icon: Truck },
  { key: "other", icon: Store },
] as const;

export function OnboardingWizard({ plans, emailVerified }: { plans: Plan[]; emailVerified: boolean }) {
  const { d, locale } = useI18n();
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [slugState, setSlugState] = useState<"idle" | "checking" | "ok" | "taken">("idle");
  const [logo, setLogo] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const form = useForm<OnboardingInput>({
    defaultValues: {
      name: "", business_type: "restaurant", country_code: "SA", city: "", phone: "", branch_name: "",
      branch_address: "", slug: "", plan_code: plans.find((p) => p.code === "pro")?.code ?? plans[0]?.code ?? "free",
      start_trial: true, billing_cycle: "monthly",
    },
    mode: "onTouched",
  });
  const { register, watch, setValue, trigger, formState: { errors } } = form;
  const slug = watch("slug");
  const planCode = watch("plan_code");
  const selectedPlan = plans.find((p) => p.code === planCode);

  useEffect(() => {
    if (!slug || slug.length < 3) {
      setSlugState("idle"); // eslint-disable-line react-hooks/set-state-in-effect -- derived async validation state
      return;
    }
    setSlugState("checking");
    const t = setTimeout(async () => setSlugState((await checkSlugAction(slug)) ? "ok" : "taken"), 400);
    return () => clearTimeout(t);
  }, [slug]);

  const steps = [d.onboarding.steps.business, d.onboarding.steps.location, d.onboarding.steps.branch, d.onboarding.steps.plan];
  const stepFields: (keyof OnboardingInput)[][] = [["name", "business_type", "slug"], ["country_code", "city", "phone"], ["branch_name"], ["plan_code"]];

  async function goNext() {
    const valid = await trigger(stepFields[step]);
    if (!valid) return;
    if (step === 0 && slugState !== "ok") return;
    setStep((s) => Math.min(s + 1, steps.length - 1));
  }

  function submit() {
    setError(null);
    start(async () => {
      const values = form.getValues();
      const res = await createOrganizationAction({ ...values, start_trial: Boolean(values.start_trial && selectedPlan && selectedPlan.trial_days > 0) });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      if (logo) {
        try {
          const path = await uploadMenuImage(logo, res.data.orgId, "branding");
          await setOrgLogoAction(res.data.orgId, path);
        } catch {
          toast.error(d.errors.invalid_file);
        }
      }
      router.replace("/dashboard?welcome=1");
      router.refresh();
    });
  }

  const req = { required: d.errors.validation };
  return (
    <div className="mt-6">
      {!emailVerified && <FormMessage className="mb-4">{d.errors.email_not_verified}</FormMessage>}
      <ol className="mb-6 grid grid-cols-4 gap-2" aria-label="progress">
        {steps.map((s, i) => (
          <li key={s} className="flex flex-col gap-1.5">
            <span className={cn("h-1.5 rounded-full", i <= step ? "bg-primary" : "bg-border")} />
            <span className={cn("text-xs", i === step ? "font-semibold text-foreground" : "text-muted-foreground")}>{s}</span>
          </li>
        ))}
      </ol>

      <div className="rounded-2xl border border-border bg-surface p-5 shadow-card sm:p-6">
        {step === 0 && (
          <div className="space-y-5">
            <Field label={d.onboarding.businessName} htmlFor="name" required error={errors.name?.message}>
              <Input id="name" {...register("name", { ...req, minLength: { value: 2, message: d.errors.validation } })} autoFocus />
            </Field>
            <fieldset>
              <legend className="mb-2 text-sm font-medium">{d.onboarding.businessType}</legend>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {types.map(({ key, icon: Icon }) => {
                  const selected = watch("business_type") === key;
                  return (
                    <button
                      type="button"
                      key={key}
                      onClick={() => setValue("business_type", key)}
                      aria-pressed={selected}
                      className={cn("flex min-h-20 flex-col items-center justify-center gap-1.5 rounded-xl border p-3 text-sm transition-colors",
                        selected ? "border-primary bg-primary-soft text-primary-soft-foreground" : "border-border hover:bg-surface-muted")}
                    >
                      <Icon className="size-5" aria-hidden />
                      {d.businessTypes[key]}
                    </button>
                  );
                })}
              </div>
            </fieldset>
            <Field label={d.onboarding.menuLink} htmlFor="slug" required hint={d.onboarding.menuLinkHint} error={errors.slug?.message}>
              <div className="flex items-stretch overflow-hidden rounded-lg border border-input focus-within:outline-2 focus-within:outline-ring" dir="ltr">
                <span className="flex items-center bg-surface-muted px-3 text-sm text-muted-foreground">/m/</span>
                <input
                  id="slug"
                  className="h-11 min-w-0 flex-1 bg-surface px-3 text-base outline-none sm:text-sm"
                  {...register("slug", { ...req, pattern: { value: /^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/, message: d.onboarding.menuLinkHint },
                    onChange: (e) => setValue("slug", e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "")) })}
                  autoCapitalize="none" autoCorrect="off" spellCheck={false}
                />
                <span className="flex w-10 items-center justify-center" aria-live="polite">
                  {slugState === "checking" && <Loader2 className="size-4 animate-spin text-muted-foreground" aria-hidden />}
                  {slugState === "ok" && <Check className="size-4 text-primary" aria-label={d.onboarding.slugAvailable} />}
                  {slugState === "taken" && <X className="size-4 text-danger" aria-label={d.onboarding.slugTaken} />}
                </span>
              </div>
              {slugState === "taken" && <p className="text-xs font-medium text-danger">{d.onboarding.slugTaken}</p>}
            </Field>
          </div>
        )}

        {step === 1 && (
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label={d.onboarding.country} htmlFor="country_code" required>
              <NativeSelect id="country_code" {...register("country_code")}>
                {(Object.keys(d.countries) as (keyof typeof d.countries)[]).map((c) => (
                  <option key={c} value={c}>{d.countries[c]}</option>
                ))}
              </NativeSelect>
            </Field>
            <Field label={d.common.city} htmlFor="city" required error={errors.city?.message}>
              <Input id="city" {...register("city", { ...req, minLength: { value: 2, message: d.errors.validation } })} />
            </Field>
            <Field label={d.onboarding.contactPhone} htmlFor="phone" required error={errors.phone?.message} className="sm:col-span-2">
              <Input id="phone" type="tel" inputMode="tel" dir="ltr" placeholder="+9665XXXXXXXX"
                {...register("phone", { ...req, pattern: { value: /^\+?[0-9\s-]{7,18}$/, message: d.errors.invalid_phone } })} />
            </Field>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <Field label={d.onboarding.branchName} htmlFor="branch_name" required hint={d.onboarding.branchNameHint} error={errors.branch_name?.message}>
              <Input id="branch_name" {...register("branch_name", req)} />
            </Field>
            <Field label={d.onboarding.branchAddress} htmlFor="branch_address">
              <Input id="branch_address" {...register("branch_address")} />
            </Field>
            <Field label={d.onboarding.logo} htmlFor="logo" hint={d.onboarding.logoHint}>
              <Input id="logo" type="file" accept="image/png,image/jpeg,image/webp" className="py-2"
                onChange={(e) => setLogo(e.target.files?.[0] ?? null)} />
            </Field>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <div className="inline-flex rounded-lg bg-surface-muted p-1" role="radiogroup">
              {(["monthly", "yearly"] as const).map((c) => (
                <button key={c} type="button" role="radio" aria-checked={watch("billing_cycle") === c}
                  onClick={() => setValue("billing_cycle", c)}
                  className={cn("h-9 rounded-md px-4 text-sm font-medium", watch("billing_cycle") === c ? "bg-surface shadow-sm" : "text-muted-foreground")}>
                  {d.subscription[c]}
                </button>
              ))}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {plans.map((p) => {
                const selected = planCode === p.code;
                const yearly = watch("billing_cycle") === "yearly";
                return (
                  <button type="button" key={p.code} onClick={() => setValue("plan_code", p.code)} aria-pressed={selected}
                    className={cn("rounded-xl border p-4 text-start transition-colors", selected ? "border-primary ring-2 ring-primary/20" : "border-border hover:bg-surface-muted")}>
                    <div className="flex items-center justify-between">
                      <span className="font-bold">{locale === "en" ? p.name_en : p.name_ar}</span>
                      {selected && <Check className="size-4 text-primary" aria-hidden />}
                    </div>
                    <p className="mt-1 text-lg font-bold tabular">
                      {formatMoney(yearly ? p.price_yearly_minor : p.price_monthly_minor, "SAR", locale)}
                      <span className="text-xs font-normal text-muted-foreground"> {yearly ? d.subscription.perYear : d.subscription.perMonth}</span>
                    </p>
                    <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
                      <li>{d.subscription.limits.branches}: {p.max_branches ?? d.common.unlimited}</li>
                      <li>{d.subscription.limits.products}: {p.max_products ?? d.common.unlimited}</li>
                      {p.features.slice(0, 4).map((f) => <li key={f}>✓ {d.subscription.features[f as keyof typeof d.subscription.features] ?? f}</li>)}
                    </ul>
                  </button>
                );
              })}
            </div>
            {selectedPlan && !selectedPlan.is_default_free && selectedPlan.trial_days > 0 && (
              <label className="flex items-center justify-between gap-3 rounded-xl bg-primary-soft p-4 text-primary-soft-foreground">
                <span className="text-sm font-semibold">{fmt(d.onboarding.startTrial, { days: selectedPlan.trial_days })}</span>
                <Switch checked={watch("start_trial")} onCheckedChange={(v) => setValue("start_trial", v)} />
              </label>
            )}
            {selectedPlan && !selectedPlan.is_default_free && !watch("start_trial") && (
              <FormMessage type="info">{d.subscription.payInstructions}</FormMessage>
            )}
          </div>
        )}

        {error && <FormMessage className="mt-4">{error}</FormMessage>}

        <div className="mt-6 flex items-center justify-between gap-2">
          <Button type="button" variant="ghost" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0 || pending}>
            {d.common.previous}
          </Button>
          {step < steps.length - 1 ? (
            <Button type="button" onClick={goNext} disabled={step === 0 && slugState !== "ok"}>{d.common.next}</Button>
          ) : (
            <Button type="button" onClick={submit} loading={pending} disabled={!emailVerified}>
              {pending ? d.onboarding.creating : d.onboarding.finish}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
