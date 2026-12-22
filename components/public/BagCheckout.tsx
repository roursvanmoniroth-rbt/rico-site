"use client";
import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { Minus, Plus, Send } from "lucide-react";
import { clearBag, MAX_QTY, setQuantity, useBag, type BagItem } from "@/lib/bag";
import { placeOrder, type OrderError } from "@/lib/actions/orders";
import { formatPrice } from "@/lib/format";
import { pick } from "@/lib/i18n/pick";
import type { Dict, Locale } from "@/lib/i18n/dict";

const field = "mt-1.5 w-full border border-neutral-400 bg-white px-4 text-base focus:border-gold focus:outline-none focus:ring-1 focus:ring-gold";

export function BagCheckout({ t, locale, currency, showPrices, payments, bankDetails, khqrUrl, address, telegram }: {
  t: Dict; locale: Locale; currency: string; showPrices: boolean; payments: ("cod" | "bank")[];
  bankDetails: string; khqrUrl: string | null; address: string; telegram: string | null;
}) {
  const bag = useBag();
  const [method, setMethod] = useState<"delivery" | "pickup">("delivery");
  const [payment, setPayment] = useState(payments[0]);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ number: string; payment: "cod" | "bank"; text: string } | null>(null);
  const [pending, start] = useTransition();
  const top = useRef<HTMLDivElement>(null);
  // The bag lives in the browser, so the server can't render it
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  useEffect(() => { if (done) top.current?.scrollIntoView({ block: "center" }); }, [done]);

  const itemName = (i: BagItem) => pick(locale, i.name_en, i.name_km);
  const itemColour = (i: BagItem) => pick(locale, i.colour_en, i.colour_km);
  const total = showPrices && bag.every((i) => i.price !== null) ? bag.reduce((n, i) => n + i.price! * i.quantity, 0) : null;
  const messages: Record<OrderError, string> = {
    ORDERS_OFF: t.webOrdersOff, BAD_CONTACT: t.errContact, BAD_ADDRESS: t.errAddress, BAD_PAYMENT: t.errOrder,
    BAD_ITEMS: t.errOrder, OUT_OF_STOCK: t.errStock, NO_PRICE: t.errPrice, TOO_MANY: t.errTooMany, FAILED: t.errOrder,
  };

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const v = (k: string) => String(f.get(k) ?? "").trim();
    setError(null);
    start(async () => {
      try {
        const r = await placeOrder({
          name: v("name"), phone: v("phone"), method, payment, address: v("address"), note: v("note"), website: v("website"),
          items: bag.map((i) => ({ code: i.code, colour_id: i.colour_id, size_id: i.size_id, quantity: i.quantity })),
        });
        if (!r.ok) return setError([messages[r.code], r.detail].filter(Boolean).join(" "));
        const text = [`${t.orderNumber}: ${r.number}`, v("name"), ...bag.map((i) => `${i.quantity} × ${itemName(i)} (${i.code}), ${itemColour(i)}, ${i.size}`)].join("\n");
        setDone({ number: r.number, payment, text });
        clearBag();
      } catch {
        setError(t.errOrder);
      }
    });
  };

  if (!ready) return <div className="min-h-64" />;

  if (done) {
    return (
      <div ref={top} className="max-w-xl space-y-6" role="status">
        <p className="font-display text-3xl">{t.orderThanks}</p>
        <p className="border-y border-neutral-200 py-4 text-lg">{t.orderNumber} <strong className="ml-2">{done.number}</strong></p>
        <p className="text-[15px] leading-relaxed">{t.orderNext}</p>
        {done.payment === "bank" && (
          <div className="space-y-3 bg-tile p-5 text-[15px] leading-relaxed">
            <p className="font-medium">{t.payBank}</p>
            {bankDetails || khqrUrl ? (
              <>
                <p>{t.payAfterConfirm}</p>
                {bankDetails && <p className="whitespace-pre-line">{bankDetails}</p>}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {khqrUrl && <img src={khqrUrl} alt="KHQR" className="w-full max-w-64 bg-white object-contain" />}
              </>
            ) : <p>{t.payDetailsLater}</p>}
          </div>
        )}
        {telegram && (
          <a href={`${telegram}?text=${encodeURIComponent(done.text)}`} target="_blank" rel="noopener noreferrer" className="flex min-h-14 items-center justify-center gap-3 border border-gold-800 px-5 font-medium text-gold-800 hover:bg-gold-800 hover:text-white">
            <Send className="h-5 w-5" strokeWidth={1.5} /> {t.sendOnTelegram}
          </a>
        )}
        <Link href="/products" className="inline-block text-[15px] underline underline-offset-4 hover:text-gold">{t.continueShopping}</Link>
      </div>
    );
  }

  if (!bag.length) {
    return (
      <div className="space-y-6">
        <p className="text-lg text-ink-600">{t.bagEmpty}</p>
        <Link href="/products" className="inline-flex h-14 items-center bg-gold px-8 font-medium text-white hover:bg-gold-600">{t.continueShopping}</Link>
      </div>
    );
  }

  const option = (name: string, value: string, label: string, checked: boolean, onChange: () => void) => (
    <label className={`flex min-h-14 cursor-pointer items-center gap-3 border px-4 text-[15px] ${checked ? "border-gold-800 ring-1 ring-gold-800" : "border-neutral-400"}`}>
      <input type="radio" name={name} value={value} checked={checked} onChange={onChange} className="h-5 w-5 accent-gold" /> {label}
    </label>
  );

  return (
    <div className="grid gap-12 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
      <div>
        <ul className="border-t border-neutral-200">
          {bag.map((i) => (
            <li key={`${i.code}-${i.colour_id}-${i.size_id}`} className="flex gap-4 border-b border-neutral-200 py-5">
              <Link href={`/products/${i.code}?colour=${i.colour_id}`} className="h-32 w-28 shrink-0 bg-tile">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {i.thumb && <img src={i.thumb} alt="" className="h-full w-full object-contain" />}
              </Link>
              <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex justify-between gap-3">
                  <p className="text-[15px] font-medium leading-snug">{itemName(i)}</p>
                  {showPrices && i.price !== null && <p className="font-semibold">{formatPrice(i.price * i.quantity, currency)}</p>}
                </div>
                <p className="mt-1 text-sm text-ink-400">{i.code} · {itemColour(i)} · {t.size} {i.size}</p>
                <div className="mt-auto flex items-center justify-between pt-3">
                  <div className="flex items-center border border-neutral-400" role="group" aria-label={t.quantity}>
                    <button type="button" className="flex h-11 w-11 items-center justify-center disabled:opacity-30" disabled={i.quantity <= 1} onClick={() => setQuantity(i, i.quantity - 1)} aria-label="−1"><Minus className="h-4 w-4" /></button>
                    <span className="w-8 text-center" aria-live="polite">{i.quantity}</span>
                    <button type="button" className="flex h-11 w-11 items-center justify-center disabled:opacity-30" disabled={i.quantity >= MAX_QTY} onClick={() => setQuantity(i, i.quantity + 1)} aria-label="+1"><Plus className="h-4 w-4" /></button>
                  </div>
                  <button type="button" onClick={() => setQuantity(i, 0)} className="min-h-11 text-sm underline underline-offset-4 hover:text-gold">{t.remove}</button>
                </div>
              </div>
            </li>
          ))}
        </ul>
        {total !== null
          ? <p className="flex justify-between py-5 text-xl font-semibold"><span>{t.total}</span><span>{formatPrice(total, currency)}</span></p>
          : <p className="py-5 text-[15px] text-ink-600">{t.totalConfirmed}</p>}
        <Link href="/products" className="text-[15px] underline underline-offset-4 hover:text-gold">{t.continueShopping}</Link>
      </div>

      <form onSubmit={submit} className="space-y-6">
        <h2 className="font-display text-3xl">{t.yourDetails}</h2>
        <label className="block text-[15px]">{t.yourName}<input name="name" required maxLength={100} autoComplete="name" className={`${field} h-14`} /></label>
        <label className="block text-[15px]">{t.phone}<input name="phone" type="tel" required minLength={8} maxLength={20} autoComplete="tel" className={`${field} h-14`} /></label>
        <fieldset className="space-y-2">
          <legend className="mb-2 text-[15px]">{t.howToReceive}</legend>
          {option("method", "delivery", t.delivery, method === "delivery", () => setMethod("delivery"))}
          {option("method", "pickup", t.pickup, method === "pickup", () => setMethod("pickup"))}
          {method === "pickup" && address && <p className="pt-1 text-sm leading-relaxed text-ink-400">{address}</p>}
        </fieldset>
        {method === "delivery" && <label className="block text-[15px]">{t.deliveryAddress}<textarea name="address" required maxLength={500} autoComplete="street-address" className={`${field} min-h-24 py-3`} /></label>}
        <fieldset className="space-y-2">
          <legend className="mb-2 text-[15px]">{t.howToPay}</legend>
          {payments.includes("cod") && option("payment", "cod", method === "pickup" ? t.payCodPickup : t.payCod, payment === "cod", () => setPayment("cod"))}
          {payments.includes("bank") && option("payment", "bank", t.payBank, payment === "bank", () => setPayment("bank"))}
        </fieldset>
        <label className="block text-[15px]">{t.noteOptional}<textarea name="note" maxLength={500} className={`${field} min-h-20 py-3`} /></label>
        <div className="hidden" aria-hidden><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
        {error && <p role="alert" className="border border-red-300 bg-red-50 px-4 py-3 text-[15px] text-red-800">{error}</p>}
        <button disabled={pending} className="h-14 w-full bg-gold text-base font-medium text-white hover:bg-gold-600 disabled:opacity-60">{pending ? t.placingOrder : t.placeOrder}</button>
        <p className="text-sm leading-relaxed text-ink-600">{t.orderNotice}</p>
      </form>
    </div>
  );
}
