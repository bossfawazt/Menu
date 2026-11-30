import { requirePermission } from "@/server/org-context";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/i18n/server";
import { formatDateTime } from "@/lib/format";
import { siteUrl } from "@/lib/supabase/env";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { SettingsForm, ProfileForm, CopyLink } from "./settings-form";

export const metadata = { title: "الإعدادات" };

export default async function SettingsPage() {
  const ctx = await requirePermission("org.manage");
  const { d, locale } = await getI18n();
  const supabase = await createClient();
  const [{ data: org }, { data: s }, { data: audit }, { data: grants }, { data: profile }] = await Promise.all([
    supabase.from("organizations").select("name, business_type, city, phone, timezone, slug").eq("id", ctx.orgId).single(),
    supabase.from("restaurant_settings").select("*").eq("org_id", ctx.orgId).single(),
    supabase.from("audit_logs").select("id, action, entity_type, created_at, actor_id, metadata").eq("org_id", ctx.orgId).order("created_at", { ascending: false }).limit(50),
    supabase.from("support_access_grants").select("id, reason, expires_at, revoked_at, created_at").eq("org_id", ctx.orgId).order("created_at", { ascending: false }).limit(10),
    supabase.from("profiles").select("full_name, phone").eq("id", ctx.userId).single(),
  ]);
  const actorIds = [...new Set((audit ?? []).map((a) => a.actor_id).filter(Boolean))] as string[];
  const { data: actors } = actorIds.length ? await supabase.from("profiles").select("id, full_name, email").in("id", actorIds) : { data: [] };
  const menuUrl = `${siteUrl()}/m/${org!.slug}`;
  return (
    <>
      <PageHeader title={d.settings.title} description={d.settings.subtitle} />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <SettingsForm initial={{
            name: org!.name, business_type: org!.business_type, city: org!.city ?? "", phone: org!.phone ?? "", timezone: org!.timezone as "Asia/Riyadh",
            tax_rate: String(s!.tax_rate_bps / 100), prices_include_tax: s!.prices_include_tax, tax_number: s!.tax_number ?? "",
            require_customer_name: s!.require_customer_name, require_customer_phone: s!.require_customer_phone, allow_order_notes: s!.allow_order_notes,
            default_locale: s!.default_locale as "ar",
          }} />
        </div>
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle>{d.settings.menuUrl}</CardTitle></CardHeader>
            <CardContent><CopyLink url={menuUrl} /></CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>{d.settings.account}</CardTitle><CardDescription dir="ltr">{ctx.email}</CardDescription></CardHeader>
            <CardContent><ProfileForm initial={{ full_name: profile?.full_name ?? "", phone: profile?.phone ?? "" }} /></CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>{d.settings.supportAccess}</CardTitle><CardDescription>{d.settings.supportAccessHint}</CardDescription></CardHeader>
            <CardContent>
              {!grants?.length ? <p className="text-sm text-muted-foreground">{d.common.none}</p> : (
                <ul className="space-y-2 text-sm">{grants.map((g) => (
                  <li key={g.id} className="rounded-lg bg-surface-muted p-2">
                    <p>{g.reason}</p>
                    <p className="text-xs text-muted-foreground">{formatDateTime(g.created_at, locale)} → {formatDateTime(g.expires_at, locale)} {g.revoked_at && <Badge variant="neutral">revoked</Badge>}</p>
                  </li>
                ))}</ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
      <Card className="mt-4">
        <CardHeader><CardTitle>{d.settings.audit}</CardTitle></CardHeader>
        <CardContent className="p-0">
          <Table>
            <THead><TR><TH>{d.common.date}</TH><TH>{d.admin.audit.actor}</TH><TH>{d.admin.audit.action}</TH><TH>{d.common.notes}</TH></TR></THead>
            <TBody>{(audit ?? []).map((a) => {
              const actor = actors?.find((x) => x.id === a.actor_id);
              const changed = (a.metadata as { changed?: string[] }).changed;
              return (
                <TR key={a.id}>
                  <TD className="whitespace-nowrap text-xs text-muted-foreground">{formatDateTime(a.created_at, locale, ctx.org.timezone)}</TD>
                  <TD className="text-sm">{actor?.full_name ?? actor?.email ?? "—"}</TD>
                  <TD className="font-mono text-xs" dir="ltr">{a.action}</TD>
                  <TD className="max-w-xs truncate font-mono text-xs text-muted-foreground" dir="ltr">{changed?.join(", ")}</TD>
                </TR>
              );
            })}</TBody>
          </Table>
        </CardContent>
      </Card>
    </>
  );
}
