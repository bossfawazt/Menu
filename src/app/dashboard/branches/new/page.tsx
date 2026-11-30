import { requirePermission } from "@/server/org-context";
import { getI18n } from "@/i18n/server";
import { PageHeader } from "@/components/shared/page-header";
import { BranchForm } from "../branch-form";

export default async function NewBranchPage() {
  const ctx = await requirePermission("branches.manage");
  const { d } = await getI18n();
  return (
    <>
      <PageHeader title={d.branches.add} />
      <BranchForm orgId={ctx.orgId} branch={null} />
    </>
  );
}
