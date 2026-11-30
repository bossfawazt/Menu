import Link from "next/link";
import { Building2, MapPin, Phone, Plus } from "lucide-react";
import { requirePermission } from "@/server/org-context";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/i18n/server";
import { fmt } from "@/i18n/config";
import { pickText } from "@/lib/format";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PauseToggle } from "./pause-toggle";

export const metadata = { title: "الفروع" };

export default async function BranchesPage() {
  const ctx = await requirePermission("branches.manage");
  const { d, locale } = await getI18n();
  const supabase = await createClient();
  const { data: branches } = await supabase.from("branches")
    .select("id, name_ar, name_en, address, city, phone, status, accepting_orders, accepts_dine_in, accepts_pickup")
    .eq("org_id", ctx.orgId).is("deleted_at", null).order("sort_order").order("created_at");
  const limit = ctx.entitlements.plan.max_branches;
  const used = branches?.length ?? 0;
  const atLimit = limit !== null && used >= limit;
  return (
    <>
      <PageHeader
        title={d.branches.title}
        description={limit ? fmt(d.branches.usage, { used, limit }) : d.branches.subtitle}
        actions={atLimit ? (
          <Button asChild variant="outline"><Link href="/dashboard/subscription">{d.common.upgradeCta}</Link></Button>
        ) : (
          <Button asChild><Link href="/dashboard/branches/new"><Plus aria-hidden />{d.branches.add}</Link></Button>
        )}
      />
      {used === 0 ? <EmptyState icon={Building2} title={d.branches.empty} /> : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {branches!.map((b) => (
            <Card key={b.id}>
              <CardContent className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <Link href={`/dashboard/branches/${b.id}`} className="font-bold hover:text-primary">{pickText(b.name_ar, b.name_en, locale)}</Link>
                  <Badge variant={b.status === "active" ? "default" : "neutral"}>{b.status === "active" ? d.common.active : d.common.inactive}</Badge>
                </div>
                <div className="space-y-1 text-sm text-muted-foreground">
                  {(b.address || b.city) && <p className="flex items-center gap-1.5"><MapPin className="size-4 shrink-0" aria-hidden />{[b.address, b.city].filter(Boolean).join("، ")}</p>}
                  {b.phone && <p className="flex items-center gap-1.5" dir="ltr"><Phone className="size-4 shrink-0" aria-hidden />{b.phone}</p>}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {b.accepts_dine_in && <Badge variant="neutral">{d.orderType.dine_in}</Badge>}
                  {b.accepts_pickup && <Badge variant="neutral">{d.orderType.pickup}</Badge>}
                </div>
                <div className="flex items-center justify-between border-t border-border pt-3">
                  <PauseToggle id={b.id} accepting={b.accepting_orders} />
                  <Button asChild variant="outline" size="sm"><Link href={`/dashboard/branches/${b.id}`}>{d.common.edit}</Link></Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
