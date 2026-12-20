import { MessageCircle, Phone, Send } from "lucide-react";
import { messengerLink, telegramLink } from "@/lib/format";
import type { Dict } from "@/lib/i18n/dict";
import type { PublicSettings } from "@/lib/types";

/** Telegram / Messenger / phone buttons. Only shows the channels filled in under Settings. */
export function ContactButtons({ s, t, message, compact }: { s: PublicSettings; t: Dict; message?: string; compact?: boolean }) {
  const tg = telegramLink(s.telegram_username);
  const ms = messengerLink(s.messenger_username);
  const cls = compact
    ? "inline-flex items-center gap-2 rounded-md border border-ink px-4 py-2 text-sm hover:bg-ink hover:text-white"
    : "inline-flex items-center justify-center gap-2 rounded-md bg-ink px-5 py-3 text-sm text-white hover:bg-ink-600";
  if (!tg && !ms && !s.contact_phone) return null;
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
    </div>
  );
}
