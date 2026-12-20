import Link from "next/link";
import { Search } from "lucide-react";
import { LanguageSwitcher } from "./LanguageSwitcher";
import type { Dict, Locale } from "@/lib/i18n/dict";

export function Logo({ brand }: { brand: string }) {
  return (
    <Link href="/" className="flex flex-col items-center leading-none">
      <span className="font-display text-2xl font-semibold tracking-[0.18em] text-ink sm:text-3xl">{brand}</span>
      <span className="mt-1 h-px w-10 bg-gold" />
    </Link>
  );
}

export function Header({ t, locale, brand, q }: { t: Dict; locale: Locale; brand: string; q?: string }) {
  return (
    <header className="sticky top-0 z-40 border-b border-ivory-200 bg-ivory/95 backdrop-blur">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex h-16 items-center justify-between gap-4 sm:h-20">
          <nav className="hidden flex-1 gap-6 text-sm md:flex">
            <Link href="/products" className="hover:text-gold-600">{t.navShop}</Link>
            <Link href="/products?flag=new" className="hover:text-gold-600">{t.navNew}</Link>
            <Link href="/#contact" className="hover:text-gold-600">{t.navContact}</Link>
          </nav>
          <Logo brand={brand} />
          <div className="flex flex-1 items-center justify-end gap-3">
            <LanguageSwitcher locale={locale} />
          </div>
        </div>
        <form action="/products" className="relative pb-3">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-ink-300" />
          <input
            name="q"
            defaultValue={q}
            placeholder={t.searchPlaceholder}
            className="h-9 w-full rounded-full border border-ivory-200 bg-white pl-9 pr-4 text-sm focus:border-gold focus:outline-none"
            aria-label={t.search}
          />
        </form>
        <nav className="-mx-4 flex gap-5 overflow-x-auto px-4 pb-3 text-sm scrollbar-none md:hidden">
          <Link href="/products" className="shrink-0">{t.navShop}</Link>
          <Link href="/products?flag=new" className="shrink-0">{t.navNew}</Link>
          <Link href="/#contact" className="shrink-0">{t.navContact}</Link>
        </nav>
      </div>
    </header>
  );
}
