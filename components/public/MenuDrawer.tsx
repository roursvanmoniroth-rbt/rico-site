"use client";
import Link from "next/link";
import { useState } from "react";
import { Menu } from "lucide-react";
import { Drawer } from "./Drawer";

export function MenuDrawer({ links, title, closeLabel }: { links: { href: string; label: string }[]; title: string; closeLabel: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="flex h-11 w-11 items-center justify-center hover:text-gold lg:hidden" aria-label={title}>
        <Menu className="h-6 w-6" strokeWidth={1.5} />
      </button>
      <Drawer open={open} onClose={() => setOpen(false)} title={title} closeLabel={closeLabel} side="right">
        <ul>
          {links.map((l) => (
            <li key={l.href}><Link href={l.href} onClick={() => setOpen(false)} className="block border-b border-neutral-100 py-4 text-lg hover:text-gold">{l.label}</Link></li>
          ))}
        </ul>
      </Drawer>
    </>
  );
}
