"use client";
import { useState } from "react";
import { Menu } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

export function MobileNav({ links }: { links: { href: string; label: string }[] }) {
  const { d } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="ghost" size="icon-sm" className="md:hidden" onClick={() => setOpen(true)} aria-label={d.common.menu}><Menu aria-hidden /></Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent side="start" closeLabel={d.common.close}>
          <DialogTitle className="p-5 pb-2">{d.common.menu}</DialogTitle>
          <nav className="flex flex-col p-3">
            {links.map((l) => <a key={l.href} href={l.href} onClick={() => setOpen(false)} className="rounded-lg px-3 py-3 font-medium hover:bg-surface-muted">{l.label}</a>)}
            <a href="/login" className="rounded-lg px-3 py-3 font-medium hover:bg-surface-muted">{d.marketing.login}</a>
          </nav>
        </DialogContent>
      </Dialog>
    </>
  );
}
