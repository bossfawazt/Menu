import Link from "next/link";
import { notFound } from "next/navigation";
import { BarChart3 } from "lucide-react";
import { requirePermission } from "@/server/org-context";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/i18n/server";
import { pickText } from "@/lib/format";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BranchForm } from "../branch-form";
import { BranchProducts } from "./branch-products";

export default async function EditBranchPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await requirePermission("branches.manage");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { d, locale } = await getI18n();
  const supabase = await createClient();
  const { data: b } = await supabase.from("branches").select("*").eq("id", id).eq("org_id", ctx.orgId).is("deleted_at", null).maybeSingle();
  if (!b) notFound();
  const [{ data: products }, { data: staff }, { count: branchCount }] = await Promise.all([
    supabase.from("products").select("id, name_ar, name_en, all_branches, product_branches(branch_id, is_available)")
      .eq("org_id", ctx.orgId).is("deleted_at", null).order("sort_order"),
    supabase.from("organization_members").select("id, role_key, all_branches, user_id, branch_members(branch_id), profile:profiles!organization_members_profile_fk(full_name, email)")
      .eq("org_id", ctx.orgId),
    supabase.from("branches").select("id", { count: "exact", head: true }).eq("org_id", ctx.orgId).is("deleted_at", null),
  ]);
  const branchStaff = (staff ?? []).filter((m) => m.all_branches || m.branch_members.some((x) => x.branch_id === id));
  return (
    <>
      <PageHeader
        title={pickText(b.name_ar, b.name_en, locale)}
        description={d.branches.edit}
        actions={<Button asChild variant="outline"><Link href={`/dashboard/reports?branch=${id}&period=30d`}><BarChart3 aria-hidden />{d.branches.report}</Link></Button>}
      />
      <BranchForm orgId={ctx.orgId} canDelete={(branchCount ?? 0) > 1} branch={{
        id: b.id, name_ar: b.name_ar, name_en: b.name_en ?? "", address: b.address ?? "", city: b.city ?? "", phone: b.phone ?? "",
        latitude: b.latitude?.toString() ?? "", longitude: b.longitude?.toString() ?? "", image_path: b.image_path, status: b.status,
        accepting_orders: b.accepting_orders, accepts_dine_in: b.accepts_dine_in, accepts_pickup: b.accepts_pickup,
        working_hours: b.working_hours as Record<string, { open: string; close: string }[]>, holidays: b.holidays,
      }} />
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>{d.branches.productsAvailability}</CardTitle></CardHeader>
          <CardContent>
            <BranchProducts branchId={id} products={(products ?? []).map((p) => ({
              id: p.id, name: pickText(p.name_ar, p.name_en, locale),
              available: p.all_branches || p.product_branches.some((x) => x.branch_id === id && x.is_available),
            }))} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>{d.branches.staff}</CardTitle></CardHeader>
          <CardContent>
            {branchStaff.length === 0 ? <p className="text-sm text-muted-foreground">{d.common.none}</p> : (
              <ul className="divide-y divide-border">
                {branchStaff.map((m) => {
                  const prof = m.profile as unknown as { full_name: string | null; email: string | null } | null;
                  return (
                    <li key={m.id} className="flex items-center justify-between py-2 text-sm">
                      <span className="truncate">{prof?.full_name ?? prof?.email}</span>
                      <span className="text-muted-foreground">{d.roles[m.role_key as keyof typeof d.roles]}</span>
                    </li>
                  );
                })}
              </ul>
            )}
            {ctx.can("staff.manage") && <Button asChild variant="link" className="mt-2"><Link href="/dashboard/staff">{d.nav.staff}</Link></Button>}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
