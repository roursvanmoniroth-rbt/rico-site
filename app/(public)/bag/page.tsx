import type { Metadata } from "next";
import { BagCheckout } from "@/components/public/BagCheckout";
import { ContactButtons } from "@/components/public/ContactButtons";
import { getDict } from "@/lib/i18n/server";
import { getPublicSettings } from "@/lib/settings";
import { imageUrl, telegramLink } from "@/lib/format";
import { pick } from "@/lib/i18n/pick";

export const metadata: Metadata = { title: "Bag", robots: { index: false } };

export default async function BagPage() {
  const [{ t, locale }, s] = await Promise.all([getDict(), getPublicSettings()]);
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-16">
      <h1 className="mb-8 font-display text-5xl lg:text-6xl">{t.bag}</h1>
      {s.order_web && (s.pay_cod || s.pay_bank) ? (
        <BagCheckout t={t} locale={locale} currency={s.currency_symbol} showPrices={s.show_prices}
          payments={[...(s.pay_cod ? ["cod" as const] : []), ...(s.pay_bank ? ["bank" as const] : [])]}
          bankDetails={s.bank_details} khqrUrl={imageUrl(s.khqr_path)}
          address={pick(locale, s.contact_address_en, s.contact_address_km)}
          telegram={telegramLink(s.telegram_username)} />
      ) : (
        <div className="space-y-6">
          <p className="text-lg">{t.webOrdersOff}</p>
          <ContactButtons s={s} t={t} locale={locale} />
        </div>
      )}
    </div>
  );
}
