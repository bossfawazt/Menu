import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requirePlatformStaff } from "@/server/admin";
import { getI18n } from "@/i18n/server";
import { formatDate, formatDateTime, formatMoney } from "@/lib/format";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { FormMessage } from "@/components/shared/form-message";
import { OrgActions } from "./org-actions";

type Detail = {
  org: { id: string; name: string; slug: string; status: "active" | "suspended"; suspension_reason: string | null; city: string | null; phone: string | null; business_type: string; created_at: string; country_code: string };
  owner: { email: string; full_name: string | null; phone: string | null; last_sign_in_at: string | null } | null;
  subscription: { state: string; status: string; plan_code: string; plan_name_ar: string; plan_name_en: string; billing_cycle: string; current_period_end: string | null; trial_ends_at: string | null; discount_percent: number; cancel_at_period_end: boolean } | null;
  effective_plan: string;
  branches: { id: string; name_ar: string; city: string | null; status: string; accepting_orders: boolean }[];
  counts: { products: number; categories: number; staff: number; orders_total: number; orders_30d: number };
  events: { event_type: string; data: Record<string, unknown>; created_at: string }[];
  invoices: { id: string; number: string; total_minor: number; status: "draft" | "issued" | "paid" | "void"; issued_at: string; plan_code: string | null }[];
  audit: { action: string; entity_type: string | null; created_at: string; actor_email: string | null }[];
  support_grants: { id: string; reason: string; expires_at: string; revoked_at: string | null; created_at: string; staff_email: string }[];
};

export default async function AdminRestaurantPage({ params }: { params: Promise<{ id: string }> }) {
  const { isOwner } = await requirePlatformStaff();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { d, locale } = await getI18n();
  const supabase = await createClient();
  const [{ data }, { data: plans }] = await Promise.all([
    supabase.rpc("admin_get_organization", { p_org: id }),
    supabase.from("plans").select("code, name_ar, name_en").eq("is_active", true).order("sort_order"),
  ]);
  const x = data as unknown as Detail | null;
  if (!x) notFound();
  const s = x.subscription;
  const row = (k: string, v: React.ReactNode) => <div className="flex justify-between gap-2 py-1.5 text-sm"><dt className="text-muted-foreground">{k}</dt><dd className="text-end font-medium">{v}</dd></div>;
  return (
    <>
      <PageHeader title={x.org.name} description={`/m/${x.org.slug}`}
        actions={<Button asChild variant="outline"><a href={`/m/${x.org.slug}`} target="_blank" rel="noopener noreferrer"><ExternalLink aria-hidden />{d.admin.restaurants.openMenu}</a></Button>} />
      {x.org.status === "suspended" && <FormMessage className="mb-4">{d.admin.metrics.suspendedOrgs}: {x.org.suspension_reason}</FormMessage>}
      <FormMessage type="info" className="mb-4">{d.admin.restaurants.privacyNote}</FormMessage>
      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader><CardTitle>{d.admin.restaurants.owner}</CardTitle></CardHeader>
          <CardContent><dl className="divide-y divide-border">
            {row(d.auth.fullName, x.owner?.full_name ?? "—")}
            {row(d.common.email, <span dir="ltr">{x.owner?.email}</span>)}
            {row(d.common.phone, <span dir="ltr">{x.owner?.phone ?? x.org.phone ?? "—"}</span>)}
            {row(d.admin.restaurants.lastSignIn, x.owner?.last_sign_in_at ? formatDateTime(x.owner.last_sign_in_at, locale) : "—")}
            {row(d.onboarding.businessType, d.businessTypes[x.org.business_type as keyof typeof d.businessTypes])}
            {row(d.common.city, x.org.city ?? "—")}
            {row(d.admin.restaurants.createdAt, formatDate(x.org.created_at, locale))}
          </dl></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>{d.admin.restaurants.subscription}</CardTitle></CardHeader>
          <CardContent><dl className="divide-y divide-border">
            {row(d.admin.restaurants.plan, s ? (locale === "en" ? s.plan_name_en : s.plan_name_ar) : "—")}
            {row(d.admin.restaurants.effectivePlan, x.effective_plan)}
            {row(d.common.status, s && <Badge variant={s.state === "active" ? "default" : "warning"}>{d.subscriptionState[s.state as keyof typeof d.subscriptionState] ?? s.state}</Badge>)}
            {row(d.subscription.monthly + "/" + d.subscription.yearly, s?.billing_cycle)}
            {row(d.subscription.endsOn.replace("{date}", ""), s?.current_period_end ? formatDate(s.current_period_end, locale) : "—")}
            {row(d.admin.restaurants.discount, `${s?.discount_percent ?? 0}%`)}
          </dl></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>{d.nav.home}</CardTitle></CardHeader>
          <CardContent><dl className="divide-y divide-border">
            {row(d.admin.restaurants.branches, x.branches.length)}
            {row(d.nav.categories, x.counts.categories)}
            {row(d.admin.restaurants.products, x.counts.products)}
            {row(d.nav.staff, x.counts.staff)}
            {row(d.admin.restaurants.orders, `${x.counts.orders_total} (30d: ${x.counts.orders_30d})`)}
          </dl>
          <ul className="mt-2 space-y-1 text-xs">{x.branches.map((b) => <li key={b.id} className="flex justify-between"><span>{b.name_ar}</span><span className="text-muted-foreground">{b.city}</span></li>)}</ul>
          </CardContent>
        </Card>
      </div>

      <OrgActions orgId={x.org.id} status={x.org.status} isOwner={isOwner} plans={(plans ?? []).map((p) => ({ code: p.code, name: locale === "en" ? p.name_en : p.name_ar }))}
        grants={x.support_grants} />

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>{d.admin.restaurants.invoices}</CardTitle></CardHeader>
          <CardContent className="p-0"><Table>
            <THead><TR><TH>#</TH><TH>{d.admin.restaurants.plan}</TH><TH>{d.subscription.amount}</TH><TH>{d.common.status}</TH><TH>{d.common.date}</TH></TR></THead>
            <TBody>{x.invoices.map((i) => (
              <TR key={i.id}><TD className="font-mono text-xs" dir="ltr">{i.number}</TD><TD>{i.plan_code}</TD><TD className="tabular">{formatMoney(i.total_minor, "SAR", locale)}</TD>
                <TD><Badge variant={i.status === "paid" ? "default" : i.status === "issued" ? "warning" : "neutral"}>{d.admin.invoices[i.status]}</Badge></TD><TD className="text-xs">{formatDate(i.issued_at, locale)}</TD></TR>
            ))}</TBody>
          </Table></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>{d.admin.restaurants.events}</CardTitle></CardHeader>
          <CardContent><ul className="space-y-1.5 text-sm">{x.events.map((e, i) => (
            <li key={i} className="flex justify-between gap-2"><span className="font-mono text-xs">{e.event_type}</span><span className="text-xs text-muted-foreground">{formatDateTime(e.created_at, locale)}</span></li>
          ))}</ul></CardContent>
        </Card>
      </div>
      <Card className="mt-4">
        <CardHeader><CardTitle>{d.admin.restaurants.auditLog}</CardTitle></CardHeader>
        <CardContent className="p-0"><Table>
          <THead><TR><TH>{d.common.date}</TH><TH>{d.admin.audit.actor}</TH><TH>{d.admin.audit.action}</TH></TR></THead>
          <TBody>{x.audit.map((a, i) => (
            <TR key={i}><TD className="whitespace-nowrap text-xs">{formatDateTime(a.created_at, locale)}</TD><TD className="text-xs" dir="ltr">{a.actor_email ?? "system"}</TD><TD className="font-mono text-xs" dir="ltr">{a.action}</TD></TR>
          ))}</TBody>
        </Table></CardContent>
      </Card>
    </>
  );
}
