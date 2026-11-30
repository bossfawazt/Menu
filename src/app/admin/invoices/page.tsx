import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { requirePlatformStaff } from "@/server/admin";
import { getI18n } from "@/i18n/server";
import { formatDate, formatMoney } from "@/lib/format";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { InvoiceActions } from "./invoice-actions";

export default async function InvoicesPage() {
  const { isOwner } = await requirePlatformStaff();
  const { d, locale } = await getI18n();
  const supabase = await createClient();
  const { data } = await supabase.from("invoices").select("id, org_id, number, total_minor, tax_minor, status, issued_at, due_at, billing_cycle, plans(code), organizations(name)").order("issued_at", { ascending: false }).limit(300);
  return (
    <>
      <PageHeader title={d.admin.invoices.title} />
      <Card className="overflow-hidden"><Table>
        <THead><TR><TH>#</TH><TH>{d.settings.name}</TH><TH>{d.admin.restaurants.plan}</TH><TH>{d.subscription.amount}</TH><TH>{d.common.status}</TH><TH>{d.subscription.due}</TH><TH /></TR></THead>
        <TBody>{(data ?? []).map((i) => (
          <TR key={i.id}>
            <TD className="font-mono text-xs" dir="ltr">{i.number}</TD>
            <TD><Link href={`/admin/restaurants/${i.org_id}`} className="text-primary">{(i.organizations as unknown as { name: string }).name}</Link></TD>
            <TD>{(i.plans as unknown as { code: string } | null)?.code} · {i.billing_cycle && d.subscription[i.billing_cycle]}</TD>
            <TD className="tabular">{formatMoney(i.total_minor, "SAR", locale)}</TD>
            <TD><Badge variant={i.status === "paid" ? "default" : i.status === "issued" ? "warning" : "neutral"}>{d.admin.invoices[i.status]}</Badge></TD>
            <TD className="text-xs">{i.due_at ? formatDate(i.due_at, locale) : "—"}</TD>
            <TD>{isOwner && i.status === "issued" && <InvoiceActions id={i.id} number={i.number} />}</TD>
          </TR>
        ))}</TBody>
      </Table></Card>
    </>
  );
}
