import { requirePlatformStaff } from "@/server/admin";
import { AdminShell } from "@/components/layout/admin-shell";

export const metadata = { title: { default: "لوحة المنصة", template: "%s | MenusaaS Admin" }, robots: { index: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, role } = await requirePlatformStaff();
  return <AdminShell email={user.email ?? ""} role={role}>{children}</AdminShell>;
}
