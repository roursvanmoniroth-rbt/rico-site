"use client";
import { Check, Copy, Download, Link2, Send, Share2 } from "lucide-react";
import { useState } from "react";
import { Dialog } from "@/components/ui/dialog";
import type { Dict } from "@/lib/i18n/dict";

export interface ShareData {
  code: string;
  name: string;
  url: string;
  imageUrl: string | null;
  colour?: string;
  sizes: string[];
  price?: string | null;
  contact?: string;
}

/** The text employees paste into Telegram / Messenger. */
export function shareText(d: ShareData, t: Dict) {
  return [
    `${d.name}`,
    `${t.code}: ${d.code}`,
    d.colour ? `${t.colour}: ${d.colour}` : null,
    d.sizes.length ? `${t.availableSizes}: ${d.sizes.join(", ")}` : null,
    d.price ? `${t.price}: ${d.price}` : null,
    d.contact || null,
    d.url,
  ]
    .filter(Boolean)
    .join("\n");
}

export function ShareButton({ data, t, variant = "icon" }: { data: ShareData; t: Dict; variant?: "icon" | "full" | "link" }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen(true);
        }}
        className={
          variant === "icon"
            ? "inline-flex h-9 items-center gap-1.5 rounded-md bg-ink px-3 text-xs font-medium text-white hover:bg-ink-600"
            : variant === "link"
            ? "inline-flex min-h-11 items-center gap-2 text-[15px] underline underline-offset-4 hover:text-gold"
            : "inline-flex h-11 items-center justify-center gap-2 rounded-md border border-ink px-5 text-sm hover:bg-ink hover:text-white"
        }
        aria-label={t.share}
      >
        <Share2 className="h-4 w-4" /> {t.share}
      </button>
      <ShareDialog open={open} onClose={() => setOpen(false)} data={data} t={t} />
    </>
  );
}

export function ShareDialog({ open, onClose, data, t }: { open: boolean; onClose: () => void; data: ShareData; t: Dict }) {
  const [done, setDone] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const flash = (k: string) => {
    setDone(k);
    setTimeout(() => setDone(null), 1800);
  };
  const text = shareText(data, t);
  const fileName = `${data.code}${data.colour ? "-" + data.colour.replace(/\s+/g, "") : ""}.jpg`;

  const copy = async (value: string, key: string) => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = value;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    flash(key);
  };

  const fetchImage = async (): Promise<File | null> => {
    if (!data.imageUrl) return null;
    const res = await fetch(data.imageUrl, { mode: "cors" });
    if (!res.ok) return null;
    const blob = await res.blob();
    return new File([blob], fileName, { type: blob.type || "image/jpeg" });
  };

  const download = async () => {
    setDone("dl-busy");
    try {
      const f = await fetchImage();
      if (!f) return setMsg("No photo uploaded for this product yet.");
      const a = document.createElement("a");
      a.href = URL.createObjectURL(f);
      a.download = f.name;
      a.click();
      URL.revokeObjectURL(a.href);
      flash("dl");
    } catch {
      setMsg("Could not download the image. Check your connection.");
      setDone(null);
    }
  };

  const nativeShare = async () => {
    setMsg(null);
    if (!("share" in navigator)) return setMsg(t.shareNotSupported);
    try {
      const f = await fetchImage().catch(() => null);
      if (f && navigator.canShare?.({ files: [f] })) {
        // Photo + text: Telegram / Messenger receive the actual image
        await navigator.share({ files: [f], text, title: data.name });
      } else {
        await navigator.share({ title: data.name, text, url: data.url });
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") setMsg(t.shareNotSupported);
    }
  };

  const row = "flex w-full items-center gap-3 rounded-md border border-neutral-200 px-4 py-3 text-left text-sm hover:border-ink";

  return (
    <Dialog open={open} onClose={onClose} title={t.shareProduct}>
      <div className="mb-4 flex gap-3">
        {data.imageUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={data.imageUrl} alt="" className="h-24 w-20 rounded bg-white object-contain" />
        )}
        <pre className="flex-1 whitespace-pre-wrap font-sans text-xs text-ink-600">{text}</pre>
      </div>
      <div className="space-y-2">
        <button className={row} onClick={nativeShare}>
          <Share2 className="h-5 w-5" /> {t.shareVia}
        </button>
        <button className={row} onClick={() => copy(data.url, "link")}>
          {done === "link" ? <Check className="h-5 w-5 text-emerald-600" /> : <Link2 className="h-5 w-5" />} {done === "link" ? t.copied : t.copyLink}
        </button>
        <button className={row} onClick={() => copy(text, "details")}>
          {done === "details" ? <Check className="h-5 w-5 text-emerald-600" /> : <Copy className="h-5 w-5" />} {done === "details" ? t.copied : t.copyDetails}
        </button>
        <button className={row} onClick={download} disabled={!data.imageUrl}>
          {done === "dl" ? <Check className="h-5 w-5 text-emerald-600" /> : <Download className="h-5 w-5" />}
          {done === "dl-busy" ? t.downloading : t.downloadImage}
        </button>
        <a className={row} href={`https://t.me/share/url?url=${encodeURIComponent(data.url)}&text=${encodeURIComponent(text.replace(data.url, "").trim())}`} target="_blank" rel="noopener noreferrer">
          <Send className="h-5 w-5" /> {t.openTelegram}
        </a>
      </div>
      {msg && <p className="mt-3 text-sm text-amber-700">{msg}</p>}
    </Dialog>
  );
}
