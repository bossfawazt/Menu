import "server-only";
import { createClient } from "@/lib/supabase/server";
import { SUPPORT_BUCKET } from "@/lib/supabase/storage";
import type { Message } from "./thread";

/** Loads ticket + messages; attachments are served via short-lived signed URLs (private bucket). */
export async function loadThread(ticketId: string) {
  const supabase = await createClient();
  const { data: ticket } = await supabase.from("support_tickets").select("id, org_id, number, subject, category, status, priority, created_at, organizations(name)").eq("id", ticketId).maybeSingle();
  if (!ticket) return null;
  const { data: msgs } = await supabase.from("support_messages").select("id, body, is_staff, created_at, attachment_path, author:profiles!support_messages_author_profile_fk(full_name, email)").eq("ticket_id", ticketId).order("created_at");
  const paths = (msgs ?? []).map((m) => m.attachment_path).filter(Boolean) as string[];
  const signed = paths.length ? (await supabase.storage.from(SUPPORT_BUCKET).createSignedUrls(paths, 600)).data ?? [] : [];
  const messages: Message[] = (msgs ?? []).map((m) => {
    const author = m.author as unknown as { full_name: string | null; email: string | null } | null;
    return {
      id: m.id, body: m.body, is_staff: m.is_staff, created_at: m.created_at, author: author?.full_name ?? author?.email ?? null,
      attachment_url: m.attachment_path ? signed.find((s) => s.path === m.attachment_path)?.signedUrl ?? null : null,
    };
  });
  return { ticket, messages };
}
