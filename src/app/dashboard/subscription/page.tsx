import { requirePermission } from "@/server/org-context";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/i18n/server";
import { fmt } from "@/i18n/config";
import { formatDate, formatMoney } from "@/lib/format";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { FormMessage } from "@/components/shared/form-message";
import { PlanPicker, CancelToggle } from "./plan-picker";

export const metadata = { title: "الاشتراك" };

export default async function SubscriptionPage() {
  const ctx = await requirePermission("billing.manage");
  const { d, locale } = await getI18n();
  const supabase = await createClient();
  const e = ctx.entitlements;
  const [{ data: plans }, { data: invoices }, { data: events }, { data: bank }] = await Promise.all([
    supabase.from("plans").select("id, code, name_ar, name_en, price_monthly_minor, price_yearly_minor, max_branches, max_products, max_staff, trial_days, is_default_free, plan_features(feature_key, enabled)").eq("is_active", true).eq("is_public", true).order("sort_order"),
    supabase.from("invoices").select("id, number, total_minor, tax_minor, status, issued_at, due_at, paid_at, billing_cycle, plan_id").eq("org_id", ctx.orgId).order("issued_at", { ascending: false }).limit(24),
    supabase.from("subscription_events").select("id, event_type, created_at, data").eq("org_id", ctx.orgId).order("created_at", { ascending: false }).limit(15),
    supabase.from("platform_settings").select("value").eq("key", "billing.bank_transfer").maybeSingle(),
  ]);
  const planName = (id: string | null) => {
    const p = plans?.find((x) => x.id === id);
    return p ? (locale === "en" ? p.name_en : p.name_ar) : "";
  };
  const pendingInvoice = invoices?.find((i) => i.status === "issued");
  const bankInfo = (bank?.value ?? {}) as { bank_name?: string; iban?: string; account_name?: string; instructions_ar?: string; instructions_en?: string };
  const usageRow = (label: string, used: number, limit: number | null) => (
    <div>
      <div className="flex justify-between text-sm"><span>{label}</span><span className="tabular text-muted-foreground">{used} / {limit ?? d.common.unlimited}</span></div>
      {limit && <div className="mt-1 h-2 rounded-full bg-surface-muted"><div className={`h-2 rounded-full ${used >= limit ? "bg-danger" : "bg-primary"}`} style={{ width: `${Math.min(100, (used / limit) * 100)}%` }} /></div>}
    </div>
  );

  return (
    <>
      <PageHeader title={d.subscription.title} description={d.subscription.subtitle} />
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle>{d.subscription.currentPlan}: {locale === "en" ? e.plan.name_en : e.plan.name_ar}</CardTitle>
              <Badge variant={e.state === "active" ? "default" : e.state === "trialing" ? "info" : "warning"}>{d.subscriptionState[e.state]}</Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              {e.state === "trialing" && e.trial_ends_at ? fmt(d.subscription.trialEnds, { date: formatDate(e.trial_ends_at, locale) })
                : e.current_period_end ? fmt(e.cancel_at_period_end ? d.subscription.endsOn : d.subscription.renewsOn, { date: formatDate(e.current_period_end, locale) }) : null}
            </p>
          </CardHeader>
          <CardContent className="space-y-3">
            {usageRow(d.subscription.limits.branches, e.usage.branches, e.plan.max_branches)}
            {usageRow(d.subscription.limits.products, e.usage.products, e.plan.max_products)}
            {usageRow(d.subscription.limits.staff, e.usage.staff, e.plan.max_staff)}
            <div className="flex flex-wrap gap-1.5 pt-2">
              {e.features.map((f) => <Badge key={f} variant="neutral">{d.subscription.features[f]}</Badge>)}
            </div>
            {e.cancel_at_period_end && <FormMessage type="info">{d.subscription.downgradeScheduled}</FormMessage>}
            {e.current_period_end && e.plan.code !== "free" && <CancelToggle cancel={e.cancel_at_period_end} />}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>{d.subscription.payInvoice}</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            {e.pending_plan_id && <FormMessage type="info">{fmt(d.subscription.pendingPlan, { plan: planName(e.pending_plan_id) })}</FormMessage>}
            <p className="text-muted-foreground">{d.subscription.payInstructions}</p>
            {bankInfo.iban && (
              <dl className="space-y-1 rounded-lg bg-surface-muted p-3">
                {bankInfo.bank_name && <div><dt className="text-xs text-muted-foreground">Bank</dt><dd className="font-medium">{bankInfo.bank_name}</dd></div>}
                {bankInfo.account_name && <div><dt className="text-xs text-muted-foreground">Account</dt><dd className="font-medium">{bankInfo.account_name}</dd></div>}
                <div><dt className="text-xs text-muted-foreground">IBAN</dt><dd className="font-mono" dir="ltr">{bankInfo.iban}</dd></div>
                {pendingInvoice && <div><dt className="text-xs text-muted-foreground">{d.subscription.invoiceNo}</dt><dd className="font-mono" dir="ltr">{pendingInvoice.number}</dd></div>}
              </dl>
            )}
            {(locale === "en" ? bankInfo.instructions_en : bankInfo.instructions_ar) && <p>{locale === "en" ? bankInfo.instructions_en : bankInfo.instructions_ar}</p>}
          </CardContent>
        </Card>
      </div>

      <h2 className="mt-6 mb-3 text-lg font-bold">{d.subscription.plans}</h2>
      <PlanPicker
        currentPlanCode={e.plan.code}
        trialAvailable={!e.trial_used}
        plans={(plans ?? []).map((p) => ({ ...p, features: p.plan_features.filter((f) => f.enabled).map((f) => f.feature_key) }))}
      />
      <p className="mt-2 text-xs text-muted-foreground">{d.subscription.vatNote}</p>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>{d.subscription.invoices}</CardTitle></CardHeader>
          <CardContent className="p-0">
            {!invoices?.length ? <p className="p-5 text-sm text-muted-foreground">{d.subscription.noInvoices}</p> : (
              <Table>
                <THead><TR><TH>{d.subscription.invoiceNo}</TH><TH>{d.common.date}</TH><TH>{d.subscription.amount}</TH><TH>{d.common.status}</TH></TR></THead>
                <TBody>{invoices.map((i) => (
                  <TR key={i.id}>
                    <TD className="font-mono text-xs" dir="ltr">{i.number}</TD>
                    <TD className="whitespace-nowrap">{formatDate(i.issued_at, locale)}</TD>
                    <TD className="tabular">{formatMoney(i.total_minor, "SAR", locale)}</TD>
                    <TD><Badge variant={i.status === "paid" ? "default" : i.status === "issued" ? "warning" : "neutral"}>{d.admin.invoices[i.status]}</Badge></TD>
                  </TR>
                ))}</TBody>
              </Table>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>{d.subscription.history}</CardTitle></CardHeader>
          <CardContent>
            <ul className="space-y-2 text-sm">
              {(events ?? []).map((ev) => (
                <li key={ev.id} className="flex justify-between gap-2">
                  <span className="font-mono text-xs">{ev.event_type}</span>
                  <span className="text-xs text-muted-foreground">{formatDate(ev.created_at, locale)}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
