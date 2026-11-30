import { requirePlatformStaff } from "@/server/admin";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/i18n/server";
import { formatDateTime, formatMoney } from "@/lib/format";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";

export default async function PaymentsPage() {
  await requirePlatformStaff();
  const { d, locale } = await getI18n();
  const supabase = await createClient();
  const { data } = await supabase.from("payments").select("id, org_id, amount_minor, provider, provider_reference, method, status, paid_at, created_at, notes, organizations(name), invoices(number)").order("created_at", { ascending: false }).limit(300);
  return (
    <>
      <PageHeader title={d.admin.payments.title} actions={<Button asChild variant="outline"><Link href="/admin/invoices">{d.admin.payments.record}</Link></Button>} />
      <Card className="overflow-hidden"><Table>
        <THead><TR><TH>{d.common.date}</TH><TH>{d.settings.name}</TH><TH>{d.subscription.invoiceNo}</TH><TH>{d.subscription.amount}</TH><TH>{d.admin.payments.method}</TH><TH>{d.admin.payments.reference}</TH><TH>{d.common.status}</TH></TR></THead>
        <TBody>{(data ?? []).map((p) => (
          <TR key={p.id}>
            <TD className="whitespace-nowrap text-xs">{formatDateTime(p.paid_at ?? p.created_at, locale)}</TD>
            <TD><Link href={`/admin/restaurants/${p.org_id}`} className="text-primary">{(p.organizations as unknown as { name: string }).name}</Link></TD>
            <TD className="font-mono text-xs" dir="ltr">{(p.invoices as unknown as { number: string } | null)?.number}</TD>
            <TD className="tabular font-semibold">{formatMoney(p.amount_minor, "SAR", locale)}</TD>
            <TD>{p.provider} · {p.method && d.admin.payments.methods[p.method as keyof typeof d.admin.payments.methods]}</TD>
            <TD className="font-mono text-xs" dir="ltr">{p.provider_reference}</TD>
            <TD><Badge variant={p.status === "paid" ? "default" : "warning"}>{p.status}</Badge></TD>
          </TR>
        ))}</TBody>
      </Table></Card>
    </>
  );
}
