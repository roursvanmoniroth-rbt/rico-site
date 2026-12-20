import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ProductCard } from "@/components/public/ProductCard";
import { ContactButtons } from "@/components/public/ContactButtons";
import { getDict } from "@/lib/i18n/server";
import { getPublicSettings } from "@/lib/settings";
import { getBranches, getCategories, searchPublic } from "@/lib/catalog";
import { pick } from "@/lib/i18n/pick";

export const revalidate = 60;

function Section({ title, href, children, viewAll }: { title: string; href: string; children: React.ReactNode; viewAll: string }) {
  return (
    <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6">
      <div className="mb-6 flex items-end justify-between">
        <h2 className="font-display text-3xl text-ink sm:text-4xl">{title}</h2>
        <Link href={href} className="inline-flex items-center gap-1 text-sm text-ink-400 hover:text-gold-600">
          {viewAll} <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
      {children}
    </section>
  );
}

export default async function HomePage() {
  const [{ t, locale }, s, categories, newest, featured, best, branches] = await Promise.all([
    getDict(),
    getPublicSettings(),
    getCategories(),
    searchPublic({ flag: "new", limit: 8 }),
    searchPublic({ flag: "featured", limit: 4 }),
    searchPublic({ flag: "best", limit: 8 }),
    getBranches(),
  ]);
  const grid = "grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-4";

  return (
    <>
      {/* Hero */}
      <section className="bg-ivory">
        <div className="mx-auto flex max-w-7xl flex-col items-center px-4 py-20 text-center sm:px-6 sm:py-28">
          <p className="text-xs uppercase tracking-[0.35em] text-gold-600">{s.brand_name}</p>
          <h1 className="mt-5 max-w-3xl font-display text-4xl leading-tight text-ink sm:text-6xl">{t.heroTitle}</h1>
          <p className="mt-5 max-w-xl text-ink-400">{t.heroSubtitle}</p>
          <Link href="/products" className="mt-8 inline-flex h-12 items-center gap-2 bg-ink px-8 text-sm uppercase tracking-widest text-white hover:bg-ink-600">
            {t.shopNow}
          </Link>
        </div>
      </section>

      {newest.rows.length > 0 && (
        <Section title={t.newArrivals} href="/products?flag=new" viewAll={t.viewAll}>
          <div className={grid}>{newest.rows.map((p) => <ProductCard key={p.id} p={p} t={t} locale={locale} currency={s.currency_symbol} />)}</div>
        </Section>
      )}

      {featured.rows.length > 0 && (
        <Section title={t.featured} href="/products?flag=featured" viewAll={t.viewAll}>
          <div className={grid}>{featured.rows.map((p) => <ProductCard key={p.id} p={p} t={t} locale={locale} currency={s.currency_symbol} />)}</div>
        </Section>
      )}

      {/* Categories */}
      <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6">
        <h2 className="mb-6 font-display text-3xl text-ink sm:text-4xl">{t.shopByCategory}</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {categories.map((c) => (
            <Link key={c.id} href={`/products?category=${c.slug}`} className="group flex aspect-[5/3] items-end border border-ivory-200 bg-ivory p-4 transition-colors hover:border-gold">
              <span className="font-display text-xl text-ink group-hover:text-gold-600">{pick(locale, c.name_en, c.name_km)}</span>
            </Link>
          ))}
        </div>
      </section>

      {best.rows.length > 0 && (
        <Section title={t.bestSellers} href="/products?flag=best" viewAll={t.viewAll}>
          <div className={grid}>{best.rows.map((p) => <ProductCard key={p.id} p={p} t={t} locale={locale} currency={s.currency_symbol} />)}</div>
        </Section>
      )}

      {/* Contact */}
      <section id="contact" className="mx-auto mt-20 max-w-7xl scroll-mt-28 px-4 sm:px-6">
        <div className="grid gap-10 border border-ivory-200 bg-ivory p-8 sm:p-12 md:grid-cols-2">
          <div>
            <h2 className="font-display text-3xl text-ink sm:text-4xl">{t.contactUs}</h2>
            <span className="mt-3 block h-px w-10 bg-gold" />
            <p className="mt-4 text-ink-400">{t.contactIntro}</p>
            <div className="mt-6"><ContactButtons s={s} t={t} locale={locale} /></div>
          </div>
          {branches.length > 0 && (
            <div>
              <p className="mb-3 text-xs uppercase tracking-widest text-gold-600">{t.ourBranches}</p>
              <ul className="space-y-4 text-sm">
                {branches.map((b) => (
                  <li key={b.id}>
                    <p className="font-medium">{pick(locale, b.name_en, b.name_km)}</p>
                    {b.address && <p className="text-ink-400">{b.address}</p>}
                    {b.phone && <a href={`tel:${b.phone}`} className="text-ink-400 hover:text-ink">{b.phone}</a>}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
