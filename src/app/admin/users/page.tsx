import { requirePlatformStaff } from "@/server/admin";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/i18n/server";
import { formatDate } from "@/lib/format";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { AdminFilters } from "../admin-filters";

type U = { id: string; email: string; full_name: string | null; created_at: string; last_sign_in_at: string | null; verified: boolean; platform_role: string | null;
  memberships: { org_name: string; role: string; status: string }[] | null };

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  await requirePlatformStaff();
  const { d, locale } = await getI18n();
  const sp = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase.rpc("admin_list_users", { p_search: (sp.q || null) as string, p_page: Number(sp.page) || 1 });
  const rows = (data as unknown as { rows: U[] }).rows;
  return (
    <>
      <PageHeader title={d.admin.users.title} />
      <AdminFilters />
      <Card className="overflow-hidden"><Table>
        <THead><TR><TH>{d.common.email}</TH><TH>{d.auth.fullName}</TH><TH>{d.admin.users.memberships}</TH><TH>{d.admin.users.platformRole}</TH><TH>{d.admin.restaurants.createdAt}</TH><TH>{d.admin.restaurants.lastSignIn}</TH></TR></THead>
        <TBody>{rows.map((u) => (
          <TR key={u.id}>
            <TD className="text-xs" dir="ltr">{u.email} {u.verified && <Badge variant="neutral">{d.admin.users.verified}</Badge>}</TD>
            <TD>{u.full_name}</TD>
            <TD className="text-xs">{(u.memberships ?? []).map((m, i) => <div key={i}>{m.org_name} · {d.roles[m.role as keyof typeof d.roles]}{m.status !== "active" && ` (${m.status})`}</div>)}</TD>
            <TD>{u.platform_role && <Badge variant="warning">{d.roles[u.platform_role as keyof typeof d.roles]}</Badge>}</TD>
            <TD className="text-xs">{formatDate(u.created_at, locale)}</TD>
            <TD className="text-xs">{u.last_sign_in_at ? formatDate(u.last_sign_in_at, locale) : "—"}</TD>
          </TR>
        ))}</TBody>
      </Table></Card>
    </>
  );
}
