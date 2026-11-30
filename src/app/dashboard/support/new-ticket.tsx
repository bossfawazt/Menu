"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/i18n/client";
import { useAction } from "@/lib/use-action";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { createTicketAction } from "@/features/support/actions";
import { uploadSupportFile } from "@/features/support/upload";

export function NewTicket({ orgId }: { orgId: string }) {
  const { d } = useI18n();
  const router = useRouter();
  const { pending, run } = useAction();
  const [open, setOpen] = useState(false);
  const [v, setV] = useState({ subject: "", category: "technical", body: "" });
  const [file, setFile] = useState<File | null>(null);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button><Plus aria-hidden />{d.support.newTicket}</Button></DialogTrigger>
      <DialogContent closeLabel={d.common.close}>
        <form onSubmit={(e) => {
          e.preventDefault();
          run(async () => {
            let attachment: string | null = null;
            if (file) {
              try { attachment = await uploadSupportFile(file, orgId); } catch { toast.error(d.errors.invalid_file); return { ok: false as const, error: d.errors.invalid_file }; }
            }
            const r = await createTicketAction({ ...v, attachment });
            if (r.ok) router.push(`/dashboard/support/${r.data.id}`);
            return r;
          }, { success: d.support.created, onSuccess: () => setOpen(false) });
        }}>
          <DialogHeader><DialogTitle>{d.support.newTicket}</DialogTitle></DialogHeader>
          <DialogBody className="space-y-4">
            <Field label={d.support.subject} htmlFor="t-subject" required><Input id="t-subject" value={v.subject} onChange={(e) => setV({ ...v, subject: e.target.value })} minLength={3} maxLength={150} required /></Field>
            <Field label={d.support.category} htmlFor="t-cat">
              <NativeSelect id="t-cat" value={v.category} onChange={(e) => setV({ ...v, category: e.target.value })}>
                {Object.entries(d.support.categories).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </NativeSelect>
            </Field>
            <Field label={d.support.details} htmlFor="t-body" required><Textarea id="t-body" value={v.body} onChange={(e) => setV({ ...v, body: e.target.value })} maxLength={5000} required className="min-h-32" /></Field>
            <Field label={d.support.attachment} htmlFor="t-file"><Input id="t-file" type="file" accept="image/png,image/jpeg,image/webp,application/pdf" className="py-2" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></Field>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>{d.common.cancel}</Button>
            <Button type="submit" loading={pending}>{d.support.send}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
