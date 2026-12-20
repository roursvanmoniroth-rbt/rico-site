import Link from "next/link";
import Image from "next/image";
import type { Dict, Locale } from "@/lib/i18n/dict";
import type { Category, PublicSettings } from "@/lib/types";
import { pick } from "@/lib/i18n/pick";

export function Footer({ t, locale, s, categories }: { t: Dict; locale: Locale; s: PublicSettings; categories: Category[] }) {
  const address = pick(locale, s.contact_address_en, s.contact_address_km);
  return (
    <>
    <section className="mt-20 bg-gold-800" aria-label={s.brand_name}>
      <Image
        src="/brand/shop-front.jpg"
        alt={s.brand_name}
        width={1280}
        height={640}
        sizes="100vw"
        className="mx-auto h-auto w-full max-w-7xl"
      />
    </section>
    <footer className="border-t border-ivory-200 bg-gold-800 text-neutral-200">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-3">
        <div>
          <Image src="/brand/logo.png" alt={s.brand_name} width={160} height={160} className="h-36 w-36" />
          {address && <p className="mt-4 whitespace-pre-line text-sm">{address}</p>}
          {s.store_hours && <p className="mt-2 text-sm">{s.store_hours}</p>}
        </div>
        <div>
          <p className="mb-3 text-xs uppercase tracking-widest text-green-300">{t.categories}</p>
          <ul className="grid grid-cols-2 gap-y-2 text-sm">
            {categories.map((c) => (
              <li key={c.id}><Link href={`/products?category=${c.slug}`} className="hover:text-white">{pick(locale, c.name_en, c.name_km)}</Link></li>
            ))}
          </ul>
        </div>
        <div className="text-sm">
          <p className="mb-3 text-xs uppercase tracking-widest text-green-300">{t.contactUs}</p>
          {s.contact_phone && <p>{s.contact_phone}</p>}
          {s.contact_email && <p>{s.contact_email}</p>}
          {s.facebook_url && <a href={s.facebook_url} className="block hover:text-white" target="_blank" rel="noopener noreferrer">Facebook</a>}
          {s.telegram_username && <a href={`https://t.me/${s.telegram_username.replace(/^@/, "")}`} className="block hover:text-white" target="_blank" rel="noopener noreferrer">Telegram</a>}
          {(s.extra_links ?? []).filter((l) => l.url).map((l) => (
            <a key={l.url} href={l.url} className="block hover:text-white" target="_blank" rel="noopener noreferrer">{locale === "km" && l.label_km ? l.label_km : l.label_en}</a>
          ))}
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-5 text-xs sm:px-6">
          <span>© {new Date().getFullYear()} {s.brand_name}. {t.footerRights}</span>
          <Link href="/staff" className="hover:text-white">{t.staffLogin}</Link>
        </div>
      </div>
    </footer>
    </>
  );
}
