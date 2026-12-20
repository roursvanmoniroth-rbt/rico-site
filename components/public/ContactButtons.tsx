import { ExternalLink, MessageCircle, Phone, Send } from "lucide-react";
import { messengerLink, telegramLink } from "@/lib/format";
import type { Dict } from "@/lib/i18n/dict";
import type { PublicSettings } from "@/lib/types";

/** Telegram / Messenger / phone buttons. Only shows the channels filled in under Settings. */
export function ContactButtons({ s, t, message, compact, locale = "en" }: { s: PublicSettings; t: Dict; message?: string; compact?: boolean; locale?: "en" | "km" }) {
  const tg = telegramLink(s.telegram_username);
  const ms = messengerLink(s.messenger_username);
  const cls = compact
    ? "inline-flex items-center gap-2 rounded-md border border-ink px-4 py-2 text-sm hover:bg-ink hover:text-white"
    : "inline-flex items-center justify-center gap-2 rounded-md bg-gold px-5 py-3 text-sm text-white hover:bg-gold-600";
  const extra = (s.extra_links ?? []).filter((l) => l.url);
  if (!tg && !ms && !s.contact_phone && !extra.length) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {tg && (
        <a className={cls} href={message ? `${tg}?text=${encodeURIComponent(message)}` : tg} target="_blank" rel="noopener noreferrer">
          <Send className="h-4 w-4" /> {t.chatTelegram}
        </a>
      )}
      {ms && (
        <a className={cls} href={ms} target="_blank" rel="noopener noreferrer">
          <MessageCircle className="h-4 w-4" /> {t.chatMessenger}
        </a>
      )}
      {s.contact_phone && (
        <a className={cls} href={`tel:${s.contact_phone.split(/[\/,;]/)[0].replace(/[^\d+]/g, "")}`}>
          <Phone className="h-4 w-4" /> {t.callUs} {s.contact_phone}
        </a>
      )}
      {extra.map((l) => (
        <a key={l.url} className={cls} href={l.url} target="_blank" rel="noopener noreferrer">
          <ExternalLink className="h-4 w-4" /> {locale === "km" && l.label_km ? l.label_km : l.label_en}
        </a>
      ))}
    </div>
  );
}
