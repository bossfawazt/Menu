import { createClient } from "@/lib/supabase/server";
import { requirePlatformStaff } from "@/server/admin";
import { getI18n } from "@/i18n/server";
import { formatDate } from "@/lib/format";
import { PageHeader } from "@/components/shared/page-header";
import { Card } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { CouponForm, CouponToggle } from "./coupon-form";

export default async function CouponsPage() {
  const { isOwner } = await requirePlatformStaff();
  const { d, locale } = await getI18n();
  const supabase = await createClient();
  const [{ data }, { data: plans }] = await Promise.all([
    supabase.from("coupons").select("*").order("created_at", { ascending: false }),
    supabase.from("plans").select("code").eq("is_default_free", false).order("sort_order"),
  ]);
  return (
    <>
      <PageHeader title={d.admin.coupons.title} actions={isOwner && <CouponForm plans={(plans ?? []).map((p) => p.code)} />} />
      <Card className="overflow-hidden"><Table>
        <THead><TR><TH>{d.admin.coupons.code}</TH><TH>{d.admin.coupons.percentOff}</TH><TH>{d.admin.coupons.redeemed}</TH><TH>{d.admin.coupons.validUntil}</TH><TH>{d.admin.restaurants.plan}</TH><TH>{d.common.active}</TH></TR></THead>
        <TBody>{(data ?? []).map((c) => (
          <TR key={c.id}>
            <TD className="font-mono" dir="ltr">{c.code}</TD><TD className="tabular">{c.percent_off}%</TD>
            <TD className="tabular">{c.redeemed_count}{c.max_redemptions ? ` / ${c.max_redemptions}` : ""}</TD>
            <TD className="text-xs">{c.valid_until ? formatDate(c.valid_until, locale) : "∞"}</TD>
            <TD className="text-xs">{c.plan_codes.join(", ") || d.common.all}</TD>
            <TD>{isOwner ? <CouponToggle id={c.id} active={c.is_active} /> : String(c.is_active)}</TD>
          </TR>
        ))}</TBody>
      </Table></Card>
    </>
  );
}
