import "server-only";
import { notFound } from "next/navigation";
import { getPlatformRole, requireUser } from "./auth";

/** Platform staff only. Non-staff get a 404 so the panel's existence isn't revealed. */
export async function requirePlatformStaff(ownerOnly = false) {
  const user = await requireUser("/admin");
  const role = await getPlatformRole();
  if (!role || (ownerOnly && role !== "platform_owner")) notFound();
  return { user, role, isOwner: role === "platform_owner" };
}
