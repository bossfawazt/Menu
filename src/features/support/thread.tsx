"use client";
import { useRef, useState } from "react";
import { Paperclip, Send } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/i18n/client";
import { useAction } from "@/lib/use-action";
import { cn } from "@/lib/utils";
import { formatDateTime } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { replyTicketAction } from "./actions";
import { uploadSupportFile } from "./upload";

export type Message = { id: string; body: string; is_staff: boolean; created_at: string; author: string | null; attachment_url: string | null };

export function TicketThread({ ticketId, orgId, messages, closed, viewerIsStaff }: { ticketId: string; orgId: string; messages: Message[]; closed: boolean; viewerIsStaff: boolean }) {
  const { d, locale } = useI18n();
  const { pending, run } = useAction();
  const [body, setBody] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div>
      <ol className="space-y-3">
        {messages.map((m) => {
          const mine = m.is_staff === viewerIsStaff;
          return (
            <li key={m.id} className={cn("flex", mine ? "justify-start" : "justify-end")}>
              <div className={cn("max-w-[85%] rounded-2xl px-4 py-3", m.is_staff ? "bg-primary-soft text-primary-soft-foreground" : "bg-surface-muted")}>
                <p className="mb-1 text-xs font-semibold">{m.is_staff ? d.support.staffReply : m.author}</p>
                <p className="whitespace-pre-wrap text-sm">{m.body}</p>
                {m.attachment_url && <a href={m.attachment_url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 text-xs font-semibold underline"><Paperclip className="size-3.5" />{d.support.attachment}</a>}
                <p className="mt-1 text-[11px] opacity-60">{formatDateTime(m.created_at, locale)}</p>
              </div>
            </li>
          );
        })}
      </ol>
      {!closed && (
        <form className="mt-4 space-y-2" onSubmit={(e) => {
          e.preventDefault();
          if (!body.trim()) return;
          run(async () => {
            let path: string | null = null;
            if (file) {
              try { path = await uploadSupportFile(file, orgId); } catch { toast.error(d.errors.invalid_file); return { ok: false as const, error: d.errors.invalid_file }; }
            }
            return replyTicketAction(ticketId, body, path);
          }, { onSuccess: () => { setBody(""); setFile(null); } });
        }}>
          <Textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder={d.support.reply} maxLength={5000} aria-label={d.support.reply} />
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Button type="button" variant="ghost" size="sm" onClick={() => ref.current?.click()}><Paperclip aria-hidden />{d.support.attachment}</Button>
              {file && <span className="truncate">{file.name}</span>}
              <input ref={ref} type="file" accept="image/png,image/jpeg,image/webp,application/pdf" className="sr-only" tabIndex={-1} onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
            </div>
            <Button type="submit" loading={pending}><Send className="rtl:-scale-x-100" aria-hidden />{d.support.send}</Button>
          </div>
        </form>
      )}
    </div>
  );
}
