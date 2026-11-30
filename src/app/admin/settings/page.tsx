import { createClient } from "@/lib/supabase/server";
import { requirePlatformStaff } from "@/server/admin";
import { getI18n } from "@/i18n/server";
import { PageHeader } from "@/components/shared/page-header";
import { PlatformSettingsForm } from "./platform-settings-form";

export default async function AdminSettingsPage() {
  const { isOwner } = await requirePlatformStaff();
  const { d } = await getI18n();
  const supabase = await createClient();
  const { data } = await supabase.from("platform_settings").select("key, value");
  const get = (k: string) => ((data ?? []).find((x) => x.key === k)?.value ?? {}) as Record<string, string>;
  return (
    <>
      <PageHeader title={d.admin.settings.title} />
      <PlatformSettingsForm readOnly={!isOwner} bank={get("billing.bank_transfer")} contact={get("support.contact")} />
    </>
  );
}
