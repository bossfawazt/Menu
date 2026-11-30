import Link from "next/link";
import { SearchX } from "lucide-react";
import { getI18n } from "@/i18n/server";

export default async function MenuNotFound() {
  const { d } = await getI18n();
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-3 p-6 text-center">
      <SearchX className="size-12 text-muted-foreground" aria-hidden />
      <h1 className="text-xl font-bold">{d.publicMenu.notFound}</h1>
      <Link href="/" className="text-primary">{d.common.goHome}</Link>
    </main>
  );
}
