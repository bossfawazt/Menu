"use client";
import Link from "next/link";
import { useState } from "react";
import { Plus, QrCode, Table2, Trash2 } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { fmt } from "@/i18n/config";
import { useAction } from "@/lib/use-action";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, NativeSelect } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { createTablesAction, deleteTableAction, updateTableAction } from "@/features/tables/actions";

type T = { id: string; branch_id: string; label: string; number: number | null; seats: number | null; is_active: boolean; token: string | null; scans: number };

export function TablesManager({ branches, tables }: { branches: { id: string; name: string }[]; tables: T[] }) {
  const { d } = useI18n();
  const { run, pending } = useAction();
  const [dialog, setDialog] = useState<"single" | "bulk" | null>(null);
  const [form, setForm] = useState({ branch: branches[0]?.id ?? "", label: "", seats: "", count: "10", startAt: "1", prefix: "" });

  return (
    <>
      <div className="mb-4 flex flex-wrap justify-end gap-2">
        <Button variant="outline" asChild><Link href="/dashboard/qr"><QrCode aria-hidden />{d.nav.qr}</Link></Button>
        <Button variant="outline" onClick={() => setDialog("bulk")}><Plus aria-hidden />{d.tables.bulkAdd}</Button>
        <Button onClick={() => setDialog("single")}><Plus aria-hidden />{d.tables.add}</Button>
      </div>
      {tables.length === 0 ? (
        <EmptyState icon={Table2} title={d.tables.empty} description={d.tables.emptyBody}
          action={<Button onClick={() => setDialog("bulk")}><Plus aria-hidden />{d.tables.bulkAdd}</Button>} />
      ) : (
        <div className="space-y-4">
          {branches.map((b) => {
            const list = tables.filter((t) => t.branch_id === b.id);
            if (list.length === 0) return null;
            return (
              <Card key={b.id}>
                <CardHeader><CardTitle>{b.name} <span className="text-sm font-normal text-muted-foreground">({list.length})</span></CardTitle></CardHeader>
                <CardContent className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {list.map((t) => (
                    <div key={t.id} className="flex items-center gap-2 rounded-xl border border-border p-3">
                      <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft font-bold text-primary">{t.label.slice(0, 3)}</div>
                      <div className="min-w-0 flex-1">
                        <input
                          defaultValue={t.label}
                          aria-label={d.tables.label}
                          className="w-full truncate rounded bg-transparent font-semibold outline-none focus:bg-surface-muted"
                          onBlur={(e) => e.target.value.trim() && e.target.value !== t.label && run(() => updateTableAction(t.id, { label: e.target.value }), { success: d.common.saved })}
                        />
                        <p className="text-xs text-muted-foreground">{fmt(d.qr.scans, { n: t.scans })}</p>
                      </div>
                      <Switch checked={t.is_active} aria-label={d.common.active} onCheckedChange={(v) => run(() => updateTableAction(t.id, { is_active: v }))} />
                      <ConfirmDialog
                        trigger={<Button variant="ghost" size="icon-sm" aria-label={d.common.delete}><Trash2 aria-hidden /></Button>}
                        title={d.common.delete} description={d.tables.deleteConfirm}
                        onConfirm={async () => { await run(() => deleteTableAction(t.id), { success: d.common.saved }); }}
                      />
                    </div>
                  ))}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog open={dialog !== null} onOpenChange={(o) => !o && setDialog(null)}>
        <DialogContent closeLabel={d.common.close}>
          <form onSubmit={(e) => {
            e.preventDefault();
            const seats = form.seats ? Number(form.seats) : null;
            run(() => createTablesAction(form.branch, dialog === "bulk"
              ? { count: Number(form.count), startAt: Number(form.startAt), prefix: form.prefix, seats }
              : { label: form.label, seats }), { success: d.common.saved, onSuccess: () => setDialog(null) });
          }}>
            <DialogHeader><DialogTitle>{dialog === "bulk" ? d.tables.bulkAdd : d.tables.add}</DialogTitle></DialogHeader>
            <DialogBody className="grid gap-4 sm:grid-cols-2">
              <Field label={d.common.branch} htmlFor="t-branch" className="sm:col-span-2">
                <NativeSelect id="t-branch" value={form.branch} onChange={(e) => setForm({ ...form, branch: e.target.value })}>
                  {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </NativeSelect>
              </Field>
              {dialog === "bulk" ? (
                <>
                  <Field label={d.tables.count} htmlFor="t-count"><Input id="t-count" type="number" min={1} max={200} value={form.count} onChange={(e) => setForm({ ...form, count: e.target.value })} required /></Field>
                  <Field label={d.tables.startAt} htmlFor="t-start"><Input id="t-start" type="number" min={0} value={form.startAt} onChange={(e) => setForm({ ...form, startAt: e.target.value })} required /></Field>
                  <Field label="Prefix" htmlFor="t-prefix"><Input id="t-prefix" value={form.prefix} placeholder="T" onChange={(e) => setForm({ ...form, prefix: e.target.value })} maxLength={20} /></Field>
                </>
              ) : (
                <Field label={d.tables.label} htmlFor="t-label"><Input id="t-label" value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} required maxLength={40} /></Field>
              )}
              <Field label={d.tables.seats} htmlFor="t-seats"><Input id="t-seats" type="number" min={1} max={100} value={form.seats} onChange={(e) => setForm({ ...form, seats: e.target.value })} /></Field>
            </DialogBody>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialog(null)}>{d.common.cancel}</Button>
              <Button type="submit" loading={pending}>{d.common.create}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
