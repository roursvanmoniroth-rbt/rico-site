"use client";
import Link from "next/link";
import { useState } from "react";
import { Check, Send, ShoppingBag } from "lucide-react";
import { addToBag, type BagItem } from "@/lib/bag";
import type { Dict } from "@/lib/i18n/dict";

/** Size choice plus the order buttons that the admin has switched on. */
export function OrderPanel({ t, sizes, item, canOrderWeb, telegram, message, url }: {
  t: Dict;
  sizes: { id: string; label: string; ok: boolean }[];
  item: Omit<BagItem, "size_id" | "size" | "quantity"> | null;
  canOrderWeb: boolean;
  /** https://t.me/… or null when Telegram orders are off */
  telegram: string | null;
  message: string;
  url: string;
}) {
  const only = sizes.length === 1 && sizes[0].ok ? sizes[0].id : null;
  const [sizeId, setSizeId] = useState<string | null>(only);
  const [warn, setWarn] = useState(false);
  const [added, setAdded] = useState(false);
  const size = sizes.find((s) => s.id === sizeId);
  const anyInStock = sizes.some((s) => s.ok);
  const text = `${message}${size ? `\n${t.size}: ${size.label}` : ""}\n${url}`;
  const btn = "flex min-h-14 w-full items-center justify-center gap-3 border px-5 text-base font-medium transition-colors";

  return (
    <div>
      {sizes.length > 0 && (
        <fieldset>
          <legend className="mb-3 text-[15px]">{t.selectSize}{size && <strong className="ml-2">{size.label}</strong>}</legend>
          <div className="grid grid-cols-5 gap-2 sm:grid-cols-6">
            {sizes.map((s) => (
              <button key={s.id} type="button" disabled={!s.ok} aria-pressed={s.id === sizeId} title={s.ok ? t.inStock : t.outOfStock}
                onClick={() => { setSizeId(s.id); setWarn(false); setAdded(false); }}
                className={`h-12 border text-[15px] ${s.id === sizeId ? "border-gold-800 bg-gold-800 text-white" : s.ok ? "border-neutral-400 hover:border-gold hover:text-gold" : "cursor-not-allowed border-neutral-200 bg-neutral-50 text-ink-300 line-through"}`}>
                {s.label}
              </button>
            ))}
          </div>
        </fieldset>
      )}
      {!anyInStock && <p className="mt-3 text-[15px] text-red-700">{t.outOfStock}</p>}
      <p role="alert" className="min-h-7 pt-2 text-sm text-red-700">{warn && t.chooseSizeFirst}</p>

      <div className="space-y-3">
        {canOrderWeb && item && anyInStock && (
          <button type="button" className={`${btn} border-gold bg-gold text-white hover:bg-gold-600`}
            onClick={() => {
              if (!size) return setWarn(true);
              addToBag({ ...item, size_id: size.id, size: size.label, quantity: 1 });
              setAdded(true);
            }}>
            <ShoppingBag className="h-5 w-5" strokeWidth={1.5} /> {t.addToBag}
          </button>
        )}
        {added && (
          <p role="status" className="flex items-center justify-between bg-gold-100 px-4 py-3 text-[15px] text-gold-800">
            <span className="flex items-center gap-2"><Check className="h-5 w-5" /> {t.addedToBag}</span>
            <Link href="/bag" className="font-medium underline underline-offset-4">{t.viewBag}</Link>
          </p>
        )}
        {telegram && (
          <a href={`${telegram}?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer" className={`${btn} border-gold-800 text-gold-800 hover:bg-gold-800 hover:text-white`}>
            <Send className="h-5 w-5" strokeWidth={1.5} /> {t.orderTelegram}
          </a>
        )}
      </div>
    </div>
  );
}
