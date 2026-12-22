"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  Boxes, Building2, Images, LayoutDashboard, LayoutTemplate, ListChecks, Menu, Palette, Ruler, Settings, Shirt, ShoppingBag, Sparkles, Tags, Upload, Users, X, ExternalLink,
} from "lucide-react";
import type { Dict } from "@/lib/i18n/dict";
import type { AppRole } from "@/lib/types";

type Item = { href: string; key: keyof Dict; icon: React.ElementType; roles?: AppRole[] };

const ITEMS: Item[] = [
  { href: "/staff", key: "navOverview", icon: LayoutDashboard },
  { href: "/staff/products", key: "navProducts", icon: Shirt },
  { href: "/staff/orders", key: "navOrders", icon: ShoppingBag },
  { href: "/staff/categories", key: "navCategories", icon: Tags, roles: ["admin"] },
  { href: "/staff/sizes", key: "navSizes", icon: Ruler, roles: ["admin"] },
  { href: "/staff/colours", key: "navColours", icon: Palette, roles: ["admin"] },
  { href: "/staff/stock", key: "navStock", icon: Boxes },
  { href: "/staff/branches", key: "navBranches", icon: Building2, roles: ["admin"] },
  { href: "/staff/new-arrivals", key: "navNewArrivals", icon: Sparkles, roles: ["admin"] },
  { href: "/staff/upload", key: "navUpload", icon: Upload, roles: ["admin"] },
  { href: "/staff/images", key: "navImages", icon: Images, roles: ["admin"] },
  { href: "/staff/staff", key: "navStaff", icon: Users, roles: ["admin"] },
  { href: "/staff/activity", key: "navActivity", icon: ListChecks, roles: ["admin", "stock_manager"] },
  { href: "/staff/design", key: "navLayout", icon: LayoutTemplate, roles: ["admin"] },
  { href: "/staff/settings", key: "navSettings", icon: Settings, roles: ["admin"] },
];

export function Sidebar({ t, role, brand, newOrders }: { t: Dict; role: AppRole; brand: string; newOrders: number }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const items = ITEMS.filter((i) => !i.roles || i.roles.includes(role));
  const isActive = (href: string) => (href === "/staff" ? path === "/staff" : path.startsWith(href));

  const nav = (
    <nav className="space-y-0.5 p-3">
      {items.map((i) => (
        <Link key={i.href} href={i.href} onClick={() => setOpen(false)}
          className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm ${isActive(i.href) ? "bg-white/10 text-white" : "text-neutral-400 hover:bg-white/5 hover:text-white"}`}>
          <i.icon className="h-4 w-4" /> {t[i.key]}
          {i.key === "navOrders" && newOrders > 0 && <span className="ml-auto rounded-full bg-gold px-2 py-0.5 text-xs font-medium text-white">{newOrders}</span>}
        </Link>
      ))}
      <a href="/" target="_blank" className="mt-4 flex items-center gap-3 rounded-md px-3 py-2 text-sm text-neutral-500 hover:text-white">
        <ExternalLink className="h-4 w-4" /> {t.navViewSite}
      </a>
    </nav>
  );

  const head = (
    <div className="flex h-14 items-center justify-between border-b border-white/10 px-5">
      <Link href="/staff" className="font-display text-lg tracking-[0.15em] text-white">{brand}</Link>
    </div>
  );

  return (
    <>
      <button className="fixed left-3 top-3 z-50 rounded-md bg-ink p-2 text-white lg:hidden" onClick={() => setOpen(true)} aria-label="Menu">
        <Menu className="h-5 w-5" />
      </button>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 overflow-y-auto bg-ink lg:block">{head}{nav}</aside>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-64 overflow-y-auto bg-ink">
            <button className="absolute right-3 top-3 text-white" onClick={() => setOpen(false)} aria-label="Close"><X className="h-5 w-5" /></button>
            {head}{nav}
          </aside>
        </div>
      )}
    </>
  );
}
