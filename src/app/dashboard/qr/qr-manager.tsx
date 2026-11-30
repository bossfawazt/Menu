"use client";
import Link from "next/link";
import { Download, Plus, Printer, RefreshCw } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { fmt } from "@/i18n/config";
import { useAction } from "@/lib/use-action";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { QrImage, downloadQr, qrUrl } from "@/features/tables/qr-image";
import { createBranchQrAction, regenerateQrAction } from "@/features/tables/actions";

type Code = { id: string; kind: "menu" | "branch" | "table"; token: string; branch_id: string | null; table_id: string | null; scan_count: number; is_active: boolean; table_label: string | null };

function QrTile({ code, title, slug }: { code: Code; title: string; slug: string }) {
  const { d } = useI18n();
  const { run } = useAction();
  const url = qrUrl(code.token);
  const file = `${slug}-${title}`.replace(/\s+/g, "-");
  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-border p-3 text-center">
      <QrImage value={url} size={132} />
      <p className="font-semibold">{title}</p>
      <p className="text-xs text-muted-foreground">{fmt(d.qr.scans, { n: code.scan_count })}</p>
      <div className="flex flex-wrap justify-center gap-1">
        <Button size="sm" variant="outline" onClick={() => downloadQr(url, file, "png")}><Download aria-hidden />{d.qr.downloadPng}</Button>
        <Button size="sm" variant="outline" onClick={() => downloadQr(url, file, "svg")}><Download aria-hidden />{d.qr.downloadSvg}</Button>
        <ConfirmDialog
          trigger={<Button size="icon-sm" variant="ghost" aria-label={d.qr.regenerate} title={d.qr.regenerate}><RefreshCw aria-hidden /></Button>}
          title={d.qr.regenerate} description={d.qr.regenerateConfirm} destructive={false}
          onConfirm={async () => { await run(() => regenerateQrAction(code.id), { success: d.common.saved }); }}
        />
      </div>
    </div>
  );
}

export function QrManager({ slug, codes, branches }: { slug: string; codes: Code[]; branches: { id: string; name: string }[] }) {
  const { d } = useI18n();
  const { run, pending } = useAction();
  const menu = codes.find((c) => c.kind === "menu");
  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>{d.qr.menuQr}</CardTitle><CardDescription>{d.qr.menuQrHint}</CardDescription></CardHeader>
          <CardContent>{menu && <QrTile code={menu} title={d.qr.menuQr} slug={slug} />}</CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>{d.qr.branchQr}</CardTitle><CardDescription>{d.qr.branchQrHint}</CardDescription></CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            {branches.map((b) => {
              const code = codes.find((c) => c.kind === "branch" && c.branch_id === b.id);
              return code ? <QrTile key={b.id} code={code} title={b.name} slug={slug} /> : (
                <div key={b.id} className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border p-4 text-center">
                  <p className="font-semibold">{b.name}</p>
                  <Button size="sm" disabled={pending} onClick={() => run(() => createBranchQrAction(b.id), { success: d.common.saved })}><Plus aria-hidden />{d.qr.createBranchQr}</Button>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div><CardTitle>{d.qr.tableQr}</CardTitle><CardDescription>{d.qr.tableQrHint}</CardDescription></div>
            <div className="flex gap-2">
              <Button variant="outline" asChild><Link href="/dashboard/tables"><Plus aria-hidden />{d.tables.add}</Link></Button>
              <Button asChild><Link href="/dashboard/qr/print" target="_blank"><Printer aria-hidden />{d.qr.printCards}</Link></Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {branches.map((b) => {
            const list = codes.filter((c) => c.kind === "table" && c.branch_id === b.id).sort((x, y) => (x.table_label ?? "").localeCompare(y.table_label ?? "", undefined, { numeric: true }));
            if (!list.length) return null;
            return (
              <section key={b.id} className="mb-5">
                <h3 className="mb-2 text-sm font-semibold text-muted-foreground">{b.name}</h3>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                  {list.map((c) => <QrTile key={c.id} code={c} title={fmt(d.orders.table, { t: c.table_label ?? "" })} slug={slug} />)}
                </div>
              </section>
            );
          })}
          {!codes.some((c) => c.kind === "table") && <p className="text-sm text-muted-foreground">{d.tables.emptyBody}</p>}
        </CardContent>
      </Card>
    </div>
  );
}
