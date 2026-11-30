import Link from "next/link";
import { getI18n } from "@/i18n/server";
import { Logo } from "@/components/shared/logo";

export default async function NotFound() {
  const { d } = await getI18n();
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
      <Logo />
      <p className="text-6xl font-extrabold text-primary">404</p>
      <h1 className="text-xl font-bold">{d.common.notFound}</h1>
      <p className="text-muted-foreground">{d.common.notFoundBody}</p>
      <Link href="/" className="font-semibold text-primary">{d.common.goHome}</Link>
    </main>
  );
}
