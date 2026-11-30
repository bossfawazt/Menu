import { requirePlatformStaff } from "@/server/admin";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/i18n/server";
import { formatDate } from "@/lib/format";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { AdminFilters } from "../admin-filters";

type Row = { id: string; name: string; slug: string; status: "active" | "suspended"; city: string | null; created_at: string; owner_email: string | null;
  sub_state: "trialing" | "active" | "grace" | "expired" | null; plan_code: string | null; plan_name_ar: string | null; plan_name_en: string | null;
  branches_count: number; products_count: number; orders_count: number; current_period_end: string | null };

export default async function RestaurantsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requirePlatformStaff();
  const { d, locale } = await getI18n();
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const supabase = await createClient();
  const { data: plans } = await supabase.from("plans").select("code, name_ar, name_en").order("sort_order");
  const { data } = await supabase.rpc("admin_list_organizations", {
    p_search: (sp.q || null) as string, p_status: (sp.status || null) as string, p_plan: (sp.plan || null) as string, p_page: page, p_page_size: 25,
  });
  const res = data as unknown as { total: number; rows: Row[] };
  const pages = Math.max(1, Math.ceil(res.total / 25));
  const qs = (p: number) => `?${new URLSearchParams({ ...Object.fromEntries(Object.entries(sp).filter(([, v]) => v)) as Record<string, string>, page: String(p) })}`;
  return (
    <>
      <PageHeader title={d.admin.restaurants.title} description={`${res.total}`} />
      <AdminFilters
        statuses={[["active", d.common.active], ["suspended", d.admin.metrics.suspendedOrgs], ["trialing", d.subscriptionState.trialing], ["grace", d.subscriptionState.grace], ["expired", d.subscriptionState.expired]]}
        plans={(plans ?? []).map((p) => [p.code, locale === "en" ? p.name_en : p.name_ar])}
      />
      <Card className="overflow-hidden">
        <Table>
          <THead><TR><TH>{d.settings.name}</TH><TH>{d.admin.restaurants.owner}</TH><TH>{d.admin.restaurants.plan}</TH><TH>{d.admin.restaurants.subscription}</TH>
            <TH className="text-end">{d.admin.restaurants.branches}</TH><TH className="text-end">{d.admin.restaurants.products}</TH><TH className="text-end">{d.admin.restaurants.orders}</TH><TH>{d.admin.restaurants.createdAt}</TH></TR></THead>
          <TBody>
            {res.rows.map((r) => (
              <TR key={r.id}>
                <TD><Link href={`/admin/restaurants/${r.id}`} className="font-semibold text-primary">{r.name}</Link><p className="text-xs text-muted-foreground" dir="ltr">/m/{r.slug}</p>
                  {r.status === "suspended" && <Badge variant="danger">{d.admin.metrics.suspendedOrgs}</Badge>}</TD>
                <TD className="text-xs" dir="ltr">{r.owner_email}</TD>
                <TD>{locale === "en" ? r.plan_name_en : r.plan_name_ar}</TD>
                <TD>{r.sub_state && <Badge variant={r.sub_state === "active" ? "default" : r.sub_state === "trialing" ? "info" : "warning"}>{d.subscriptionState[r.sub_state]}</Badge>}</TD>
                <TD className="text-end tabular">{r.branches_count}</TD><TD className="text-end tabular">{r.products_count}</TD><TD className="text-end tabular">{r.orders_count}</TD>
                <TD className="whitespace-nowrap text-xs text-muted-foreground">{formatDate(r.created_at, locale)}</TD>
              </TR>
            ))}
          </TBody>
        </Table>
        <div className="flex items-center justify-between border-t border-border px-4 py-3 text-sm">
          <span className="text-muted-foreground">{d.common.page} {page} {d.common.of} {pages}</span>
          <div className="flex gap-2">
            {page > 1 && <Button asChild variant="outline" size="sm"><Link href={qs(page - 1)}>{d.common.previous}</Link></Button>}
            {page < pages && <Button asChild variant="outline" size="sm"><Link href={qs(page + 1)}>{d.common.next}</Link></Button>}
          </div>
        </div>
      </Card>
    </>
  );
}
