import Link from "next/link";
import Image from "next/image";
import { Search } from "lucide-react";
import { BagLink } from "./BagLink";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { MenuDrawer } from "./MenuDrawer";
import type { Dict, Locale } from "@/lib/i18n/dict";
import type { Category, PublicSettings } from "@/lib/types";
import { pick } from "@/lib/i18n/pick";

export function Header({ t, locale, s, categories }: { t: Dict; locale: Locale; s: PublicSettings; categories: Category[] }) {
  const links = [
    { href: "/products?flag=new", label: t.navNew },
    { href: "/products", label: t.allProducts },
    ...categories.map((c) => ({ href: `/products?category=${c.slug}`, label: pick(locale, c.name_en, c.name_km) })),
    { href: "/#contact", label: t.navContact },
  ];
  const search = (className: string) => (
    <form action="/products" className={`relative ${className}`} role="search">
      <Search className="pointer-events-none absolute left-3 top-3 h-5 w-5 text-ink-400" strokeWidth={1.5} />
      <input name="q" placeholder={t.searchPlaceholder} aria-label={t.search}
        className="h-11 w-full border border-neutral-300 bg-white pl-11 pr-3 text-base placeholder:text-ink-400 focus:border-gold focus:outline-none lg:text-sm" />
    </form>
  );
  return (
    <>
      {(s.contact_phone || s.store_hours) && (
        <p className="bg-gold-800 px-4 py-2 text-center text-xs text-white sm:text-sm">
          {[s.store_hours, s.contact_phone].filter(Boolean).join("  ·  ")}
        </p>
      )}
      <header className="sticky top-0 z-40 border-b border-neutral-200 bg-white">
        <div className="flex h-20 items-center gap-3 px-4 sm:px-6 lg:h-28 lg:gap-6 lg:px-10">
          <Link href="/" className="shrink-0" aria-label={s.brand_name}>
            <Image src="/brand/logo.png" alt={s.brand_name} width={192} height={192} priority className="h-16 w-16 lg:h-24 lg:w-24" />
          </Link>
          <nav className="hidden flex-1 flex-wrap gap-x-6 gap-y-1 text-[15px] lg:flex" aria-label={t.menu}>
            {links.map((l) => <Link key={l.href} href={l.href} className="underline-offset-8 hover:text-gold hover:underline">{l.label}</Link>)}
          </nav>
          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            {search("mr-2 hidden w-64 lg:block")}
            <LanguageSwitcher locale={locale} />
            {s.order_web && <BagLink label={t.bag} />}
            <MenuDrawer links={links} title={t.menu} closeLabel={t.close} />
          </div>
        </div>
        {search("mx-4 mb-3 sm:mx-6 lg:hidden")}
      </header>
    </>
  );
}
