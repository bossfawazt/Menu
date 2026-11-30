import Image from "next/image";
import Link from "next/link";
import { BarChart3, Building2, Check, ChefHat, ClipboardList, Mail, MessageCircle, QrCode, Smartphone, Users } from "lucide-react";
import { createAnonClient } from "@/lib/supabase/server";
import { getI18n } from "@/i18n/server";
import { formatMoney } from "@/lib/format";
import { Button } from "@/components/ui/button";

type Plan = { code: string; name_ar: string; name_en: string; price_monthly_minor: number; price_yearly_minor: number; max_branches: number | null; max_products: number | null; max_staff: number | null; trial_days: number; features: string[] };

export default async function LandingPage() {
  const { d, locale } = await getI18n();
  const m = d.marketing;
  const supabase = await createAnonClient();
  const [{ data: plansData }, { data: contactData }] = await Promise.all([supabase.rpc("get_public_plans"), supabase.rpc("get_public_contact")]);
  const plans = (plansData ?? []) as unknown as Plan[];
  const contact = (contactData ?? {}) as { email?: string; whatsapp?: string; hours_ar?: string; hours_en?: string };
  const features = [
    { icon: Smartphone, ...m.features.menu }, { icon: ClipboardList, ...m.features.orders }, { icon: ChefHat, ...m.features.kds },
    { icon: Building2, ...m.features.branches }, { icon: BarChart3, ...m.features.reports }, { icon: Users, ...m.features.staff },
  ];
  return (
    <main>
      <section className="relative overflow-hidden">
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_50%_at_70%_0%,rgba(5,150,105,0.14),transparent)]" />
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 lg:grid-cols-2 lg:py-20">
          <div>
            <h1 className="text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">{m.heroTitle}</h1>
            <p className="mt-5 text-lg leading-relaxed text-muted-foreground">{m.heroSubtitle}</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Button asChild size="lg"><Link href="/signup">{m.startTrial}</Link></Button>
              <Button asChild size="lg" variant="outline"><a href="#how">{m.nav.how}</a></Button>
            </div>
            <p className="mt-4 text-sm text-muted-foreground">{m.heroNote}</p>
          </div>
          <div className="relative mx-auto w-full max-w-md">
            <div className="relative aspect-[9/16] w-64 overflow-hidden rounded-[2.2rem] border-[10px] border-gray-900 shadow-2xl sm:w-72 ms-auto">
              <Image src="/previews/menu-mobile.png" alt={m.previewMenu} fill priority sizes="300px" className="object-cover object-top" />
            </div>
            <div className="absolute -bottom-6 start-0 hidden w-64 overflow-hidden rounded-xl border border-border shadow-xl sm:block">
              <Image src="/previews/kds.png" alt={m.previewKds} width={640} height={400} className="h-auto w-full" />
            </div>
          </div>
        </div>
      </section>

      <section id="how" className="scroll-mt-20 border-y border-border bg-surface py-16">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="text-center text-3xl font-bold">{m.howTitle}</h2>
          <ol className="mt-10 grid gap-6 md:grid-cols-3">
            {m.how.map((s, i) => (
              <li key={s.title} className="rounded-2xl border border-border bg-background p-6">
                <span className="flex size-10 items-center justify-center rounded-full bg-primary text-lg font-bold text-primary-foreground">{i + 1}</span>
                <h3 className="mt-4 text-lg font-bold">{s.title}</h3>
                <p className="mt-2 text-muted-foreground">{s.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="features" className="scroll-mt-20 py-16">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="text-center text-3xl font-bold">{m.featuresTitle}</h2>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((f) => (
              <div key={f.title} className="rounded-2xl border border-border bg-surface p-6 shadow-card">
                <span className="flex size-11 items-center justify-center rounded-xl bg-primary-soft text-primary"><f.icon className="size-5" aria-hidden /></span>
                <h3 className="mt-4 font-bold">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{f.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="border-y border-border bg-surface py-16">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="text-center text-3xl font-bold">{m.previewTitle}</h2>
          <div className="mt-10 grid items-start gap-6 lg:grid-cols-[1fr_280px]">
            <figure className="overflow-hidden rounded-2xl border border-border shadow-lg">
              <Image src="/previews/dashboard.png" alt={m.previewDashboard} width={1440} height={900} className="h-auto w-full" />
              <figcaption className="border-t border-border bg-background px-4 py-2 text-sm text-muted-foreground">{m.previewDashboard}</figcaption>
            </figure>
            <figure className="mx-auto w-64 overflow-hidden rounded-[2rem] border-8 border-gray-900 shadow-lg lg:w-full">
              <Image src="/previews/menu-product.png" alt={m.previewMenu} width={390} height={844} className="h-auto w-full" />
            </figure>
          </div>
          <div className="mt-6 flex items-center justify-center gap-2 text-sm text-muted-foreground"><QrCode className="size-4" aria-hidden />{d.qr.tableQrHint}</div>
        </div>
      </section>

      <section id="pricing" className="scroll-mt-20 py-16">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="text-center text-3xl font-bold">{m.pricingTitle}</h2>
          <p className="mx-auto mt-3 max-w-2xl text-center text-muted-foreground">{m.pricingSubtitle}</p>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {plans.map((p) => {
              const popular = p.code === "pro";
              return (
                <div key={p.code} className={`flex flex-col rounded-2xl border bg-surface p-6 ${popular ? "border-primary shadow-lg ring-2 ring-primary/20" : "border-border"}`}>
                  <h3 className="text-lg font-bold">{locale === "en" ? p.name_en : p.name_ar}</h3>
                  <p className="mt-3 text-3xl font-extrabold tabular">{formatMoney(p.price_monthly_minor, "SAR", locale)}<span className="text-sm font-normal text-muted-foreground"> {d.subscription.perMonth}</span></p>
                  {p.price_yearly_minor > 0 && <p className="text-xs text-muted-foreground">{formatMoney(p.price_yearly_minor, "SAR", locale)} {d.subscription.perYear}</p>}
                  <ul className="mt-5 flex-1 space-y-2 text-sm">
                    <li className="flex gap-2"><Check className="mt-0.5 size-4 text-primary" aria-hidden />{d.subscription.limits.branches}: {p.max_branches ?? d.common.unlimited}</li>
                    <li className="flex gap-2"><Check className="mt-0.5 size-4 text-primary" aria-hidden />{d.subscription.limits.products}: {p.max_products ?? d.common.unlimited}</li>
                    {p.features.map((f) => <li key={f} className="flex gap-2"><Check className="mt-0.5 size-4 text-primary" aria-hidden />{d.subscription.features[f as keyof typeof d.subscription.features] ?? f}</li>)}
                  </ul>
                  <Button asChild className="mt-6" variant={popular ? "default" : "outline"}><Link href="/signup">{p.trial_days > 0 ? m.startTrial : m.signup}</Link></Button>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section id="faq" className="scroll-mt-20 border-y border-border bg-surface py-16">
        <div className="mx-auto max-w-3xl px-4">
          <h2 className="text-center text-3xl font-bold">{m.faqTitle}</h2>
          <div className="mt-8 divide-y divide-border rounded-2xl border border-border bg-background">
            {m.faq.map((f) => (
              <details key={f.q} className="group p-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-semibold">{f.q}<span className="text-primary transition-transform group-open:rotate-45" aria-hidden>+</span></summary>
                <p className="mt-3 leading-relaxed text-muted-foreground">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section id="contact" className="scroll-mt-20 py-16">
        <div className="mx-auto max-w-4xl px-4">
          <div className="rounded-3xl bg-brand-900 p-8 text-white sm:p-12">
            <h2 className="text-3xl font-bold">{m.ctaTitle}</h2>
            <p className="mt-3 text-emerald-100">{m.ctaBody}</p>
            <Button asChild size="lg" className="mt-6 bg-white text-brand-900 hover:bg-emerald-50"><Link href="/signup">{m.startTrial}</Link></Button>
            <div className="mt-8 border-t border-white/15 pt-6">
              <h3 className="font-bold">{m.contactTitle}</h3>
              <p className="mt-1 text-sm text-emerald-100">{m.contactBody}</p>
              <div className="mt-4 flex flex-wrap gap-3 text-sm">
                {contact.email && <a href={`mailto:${contact.email}`} className="inline-flex items-center gap-2 rounded-lg bg-white/10 px-3 py-2 hover:bg-white/20"><Mail className="size-4" aria-hidden /><span dir="ltr">{contact.email}</span></a>}
                {contact.whatsapp && <a href={`https://wa.me/${contact.whatsapp.replace(/\D/g, "")}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-lg bg-white/10 px-3 py-2 hover:bg-white/20"><MessageCircle className="size-4" aria-hidden /><span dir="ltr">{contact.whatsapp}</span></a>}
                {(locale === "en" ? contact.hours_en : contact.hours_ar) && <span className="rounded-lg bg-white/10 px-3 py-2">{locale === "en" ? contact.hours_en : contact.hours_ar}</span>}
                {!contact.email && !contact.whatsapp && <Link href="/signup" className="rounded-lg bg-white/10 px-3 py-2 hover:bg-white/20">{d.support.newTicket}</Link>}
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
