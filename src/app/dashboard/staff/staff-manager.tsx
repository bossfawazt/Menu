"use client";
import { useState } from "react";
import { Copy, Mail, MoreVertical, UserPlus, Users } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/i18n/client";
import { fmt } from "@/i18n/config";
import { formatDate } from "@/lib/format";
import { useAction } from "@/lib/use-action";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input, NativeSelect } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { BranchSelect } from "@/components/shared/branch-select";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { FormMessage } from "@/components/shared/form-message";
import { inviteMemberAction, removeMemberAction, revokeInvitationAction, updateMemberAction } from "@/features/staff/actions";

type Member = { id: string; user_id: string; role: string; status: "active" | "disabled"; all_branches: boolean; branch_ids: string[]; name: string | null; email: string };
type Invite = { id: string; email: string; role_key: string; expires_at: string; link: string };
type Role = { key: string; branchScoped: boolean };

export function StaffManager({ currentUserId, members, invites, branches, assignableRoles }: {
  currentUserId: string; members: Member[]; invites: Invite[]; branches: { id: string; name: string }[]; assignableRoles: Role[];
}) {
  const { d, locale } = useI18n();
  const { run } = useAction();
  const [dialog, setDialog] = useState<{ mode: "invite" } | { mode: "edit"; member: Member } | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const roleName = (k: string) => d.roles[k as keyof typeof d.roles] ?? k;
  const canEdit = (m: Member) => m.user_id !== currentUserId && m.role !== "restaurant_owner" && assignableRoles.some((r) => r.key === m.role);
  const copy = async (text: string) => { await navigator.clipboard.writeText(text); toast.success(d.common.copied); };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={() => { setLink(null); setDialog({ mode: "invite" }); }} disabled={assignableRoles.length === 0}><UserPlus aria-hidden />{d.staff.invite}</Button>
      </div>
      <Card>
        <CardHeader><CardTitle><Users className="me-1 inline size-4" aria-hidden />{d.staff.members}</CardTitle></CardHeader>
        <CardContent className="pt-2">
          <ul className="divide-y divide-border">
            {members.map((m) => (
              <li key={m.id} className="flex items-center gap-3 py-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary-soft font-bold uppercase text-primary">{(m.name ?? m.email).slice(0, 1)}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{m.name ?? m.email} {m.user_id === currentUserId && <Badge variant="neutral">{d.staff.you}</Badge>}</p>
                  <p className="truncate text-xs text-muted-foreground" dir="ltr">{m.email}</p>
                  <div className="mt-1 flex flex-wrap gap-1">
                    <Badge>{roleName(m.role)}</Badge>
                    {!m.all_branches && <Badge variant="neutral">{m.branch_ids.map((b) => branches.find((x) => x.id === b)?.name).filter(Boolean).join("، ")}</Badge>}
                    {m.status === "disabled" && <Badge variant="danger">{d.staff.disabled}</Badge>}
                  </div>
                </div>
                {canEdit(m) && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild><Button variant="ghost" size="icon-sm" aria-label={d.common.actions}><MoreVertical aria-hidden /></Button></DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onSelect={() => setDialog({ mode: "edit", member: m })}>{d.common.edit}</DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => run(() => updateMemberAction(m.id, { role: m.role, status: m.status === "active" ? "disabled" : "active", all_branches: m.all_branches, branch_ids: m.branch_ids }), { success: d.common.saved })}>
                        {m.status === "active" ? d.staff.disable : d.staff.enable}
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
                {canEdit(m) && (
                  <ConfirmDialog trigger={<Button variant="ghost" size="sm" className="text-danger">{d.staff.removeAccess}</Button>}
                    title={d.staff.removeAccess} description={d.staff.removeConfirm}
                    onConfirm={async () => { await run(() => removeMemberAction(m.id), { success: d.common.saved }); }} />
                )}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      {invites.length > 0 && (
        <Card>
          <CardHeader><CardTitle><Mail className="me-1 inline size-4" aria-hidden />{d.staff.pending}</CardTitle></CardHeader>
          <CardContent className="pt-2">
            <ul className="divide-y divide-border">
              {invites.map((i) => (
                <li key={i.id} className="flex flex-wrap items-center gap-2 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium" dir="ltr">{i.email}</p>
                    <p className="text-xs text-muted-foreground">{roleName(i.role_key)} · {fmt(d.staff.expires, { date: formatDate(i.expires_at, locale) })}</p>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => copy(i.link)}><Copy aria-hidden />{d.common.copy}</Button>
                  <Button variant="ghost" size="sm" onClick={() => run(() => revokeInvitationAction(i.id), { success: d.common.saved })}>{d.staff.revoke}</Button>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {dialog && (
        <MemberDialog
          key={dialog.mode === "edit" ? dialog.member.id : "invite"}
          mode={dialog.mode}
          member={dialog.mode === "edit" ? dialog.member : null}
          roles={assignableRoles}
          branches={branches}
          link={link}
          onCopy={copy}
          onClose={() => setDialog(null)}
          onInvited={setLink}
        />
      )}
    </div>
  );
}

function MemberDialog({ mode, member, roles, branches, link, onCopy, onClose, onInvited }: {
  mode: "invite" | "edit"; member: Member | null; roles: Role[]; branches: { id: string; name: string }[]; link: string | null;
  onCopy: (s: string) => void; onClose: () => void; onInvited: (l: string) => void;
}) {
  const { d } = useI18n();
  const { pending, run } = useAction();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState(member?.role ?? roles[roles.length > 2 ? 2 : 0]?.key ?? "cashier");
  const [all, setAll] = useState(member?.all_branches ?? true);
  const [ids, setIds] = useState<string[]>(member?.branch_ids ?? []);
  const scoped = roles.find((r) => r.key === role)?.branchScoped;
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent closeLabel={d.common.close}>
        <form onSubmit={(e) => {
          e.preventDefault();
          if (mode === "invite") {
            run(async () => {
              const r = await inviteMemberAction({ email, role, all_branches: all, branch_ids: ids });
              if (r.ok) onInvited(r.data.link);
              return r;
            }, { success: d.staff.inviteSent });
          } else if (member) {
            run(() => updateMemberAction(member.id, { role, status: member.status, all_branches: all, branch_ids: ids }), { success: d.common.saved, onSuccess: onClose });
          }
        }}>
          <DialogHeader><DialogTitle>{mode === "invite" ? d.staff.invite : d.common.edit}</DialogTitle></DialogHeader>
          <DialogBody className="space-y-4">
            {link ? (
              <div className="space-y-3">
                <FormMessage type="success">{d.staff.inviteSent}</FormMessage>
                <p className="text-sm text-muted-foreground">{d.staff.inviteLinkHint}</p>
                <div className="flex gap-2">
                  <Input readOnly value={link} dir="ltr" className="text-xs" aria-label="link" onFocus={(e) => e.target.select()} />
                  <Button type="button" variant="outline" onClick={() => onCopy(link)}><Copy aria-hidden />{d.common.copy}</Button>
                </div>
              </div>
            ) : (
              <>
                {mode === "invite" && (
                  <Field label={d.common.email} htmlFor="inv-email" required>
                    <Input id="inv-email" type="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="off" />
                  </Field>
                )}
                <Field label={d.staff.role} htmlFor="inv-role">
                  <NativeSelect id="inv-role" value={role} onChange={(e) => setRole(e.target.value)}>
                    {roles.map((r) => <option key={r.key} value={r.key}>{d.roles[r.key as keyof typeof d.roles]}</option>)}
                  </NativeSelect>
                </Field>
                {(scoped || branches.length > 1) && (
                  <BranchSelect branches={branches} all={all} ids={ids} onAll={setAll} onIds={setIds} label={d.staff.branchesAccess} />
                )}
              </>
            )}
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>{d.common.close}</Button>
            {!link && <Button type="submit" loading={pending}>{mode === "invite" ? d.staff.invite : d.common.save}</Button>}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
