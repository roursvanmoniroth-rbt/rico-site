"use client";
import { useRef, useState, useTransition } from "react";
import { ArrowDown, ArrowUp, RotateCcw, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, Notice } from "@/components/ui/card";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { saveLayout } from "@/lib/actions/layout";
import { imageUrl } from "@/lib/format";
import { pick } from "@/lib/i18n/pick";
import { uploadProductImage } from "@/lib/image-client";
import { normalizeLayout, type Block, type Layout } from "@/lib/layout";
import type { Dict, Locale } from "@/lib/i18n/dict";

/** Order and visibility of page sections, the home banner and the number of item columns. */
export function LayoutForm({ initial, products, t, locale }: {
  initial: Layout; products: { code: string; name_en: string; name_km: string }[]; t: Dict; locale: Locale;
}) {
  const [l, setL] = useState(initial);
  const [msg, setMsg] = useState<{ tone: "success" | "error" | "info"; text: string } | null>(null);
  const [pending, start] = useTransition();
  const [uploading, setUploading] = useState(false);
  const file = useRef<HTMLInputElement>(null);

  const change = (patch: Partial<Layout>) => {
    setL((x) => ({ ...x, ...patch }));
    setMsg({ tone: "info", text: t.layoutUnsaved });
  };
  const upload = async (f: File | undefined) => {
    if (!f) return;
    setUploading(true);
    try {
      change({ bannerPath: (await uploadProductImage(f, "banner")).storage_path });
    } catch (e) {
      setMsg({ tone: "error", text: (e as Error).message });
    } finally {
      setUploading(false);
      if (file.current) file.current.value = "";
    }
  };
  const save = () => start(async () => {
    const r = await saveLayout(l);
    setMsg(r.ok ? { tone: "success", text: t.layoutSaved } : { tone: "error", text: r.error ?? "Failed" });
  });

  return (
    <form onSubmit={(e) => { e.preventDefault(); save(); }} className="space-y-6">
      <Card>
        <CardHeader title={t.layoutHome} description={t.layoutOrderHint} />
        <Blocks t={t} value={l.home} onChange={(home) => change({ home })}
          labels={{ hero: t.layoutBanner, new: t.newArrivals, categories: t.shopByCategory, featured: t.featured, best: t.bestSellers, contact: t.contactUs }} />
      </Card>

      <Card>
        <CardHeader title={t.layoutBanner} />
        <div className="grid gap-4 p-5 sm:grid-cols-2">
          <Field label={t.layoutBannerItem}>
            <Select value={l.bannerCode} disabled={!!l.bannerPath} onChange={(e) => change({ bannerCode: e.target.value })}>
              <option value="">{t.layoutBannerAuto}</option>
              {products.map((p) => <option key={p.code} value={p.code}>{p.code} · {pick(locale, p.name_en, p.name_km)}</option>)}
            </Select>
          </Field>
          <Field label={t.layoutBannerSide}>
            <Select value={l.bannerSide} onChange={(e) => change({ bannerSide: e.target.value as Layout["bannerSide"] })}>
              <option value="right">{t.layoutRight}</option>
              <option value="left">{t.layoutLeft}</option>
            </Select>
          </Field>
          <div className="sm:col-span-2">
            <Field label={t.layoutBannerPicture} hint={t.layoutBannerPictureHint}>
              {l.bannerPath && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={imageUrl(l.bannerPath)!} alt="" className="mb-2 h-40 w-40 border border-neutral-200 object-cover" />
              )}
              <input ref={file} type="file" accept="image/*" className="hidden" onChange={(e) => upload(e.target.files?.[0])} />
              <div className="flex gap-2">
                <Button type="button" variant="outline" disabled={uploading} onClick={() => file.current?.click()}><Upload className="h-4 w-4" /> {uploading ? "…" : l.bannerPath ? t.layoutReplace : t.layoutUpload}</Button>
                {l.bannerPath && <Button type="button" variant="ghost" onClick={() => change({ bannerPath: "" })}><Trash2 className="h-4 w-4" /> {t.layoutRemove}</Button>}
              </div>
            </Field>
          </div>
          <Field label={`${t.layoutTitle} (English)`} hint={t.layoutTextHint}><Input maxLength={120} value={l.titleEn} onChange={(e) => change({ titleEn: e.target.value })} /></Field>
          <Field label={`${t.layoutTitle} (ខ្មែរ)`} hint={t.layoutTextHint}><Input lang="km" maxLength={120} value={l.titleKm} onChange={(e) => change({ titleKm: e.target.value })} /></Field>
          <Field label={`${t.layoutText} (English)`}><Textarea maxLength={300} value={l.textEn} onChange={(e) => change({ textEn: e.target.value })} /></Field>
          <Field label={`${t.layoutText} (ខ្មែរ)`}><Textarea lang="km" maxLength={300} value={l.textKm} onChange={(e) => change({ textKm: e.target.value })} /></Field>
        </div>
      </Card>

      <Card>
        <CardHeader title={t.layoutGrid} />
        <div className="grid gap-4 p-5 sm:grid-cols-2">
          <Field label={t.layoutOnPhones}>
            <Select value={l.phoneColumns} onChange={(e) => change({ phoneColumns: e.target.value === "1" ? 1 : 2 })}><option value={1}>1</option><option value={2}>2</option></Select>
          </Field>
          <Field label={t.layoutOnComputers}>
            <Select value={l.computerColumns} onChange={(e) => change({ computerColumns: e.target.value === "3" ? 3 : 4 })}><option value={3}>3</option><option value={4}>4</option></Select>
          </Field>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title={t.layoutInfo} description={t.layoutOrderHint} />
          <Blocks t={t} value={l.info} onChange={(info) => change({ info })}
            labels={{ description: t.description, fabric: t.fabric, fit: t.sizeFit, care: t.care, visit: t.visitShop }} />
        </Card>
        <Card>
          <CardHeader title={t.layoutBelow} description={t.layoutOrderHint} />
          <Blocks t={t} value={l.below} onChange={(below) => change({ below })} labels={{ pictures: t.detailPictures, related: t.youMayLike }} />
        </Card>
      </div>

      <div className="sticky bottom-0 -mx-1 space-y-3 bg-white/95 px-1 py-3">
        {msg && <div role="status"><Notice tone={msg.tone}>{msg.text}</Notice></div>}
        <div className="flex flex-wrap gap-3">
          <Button size="lg" disabled={pending || uploading}>{pending ? t.layoutSaving : t.layoutSave}</Button>
          <Button type="button" size="lg" variant="outline" disabled={pending} onClick={() => change(normalizeLayout(null))}><RotateCcw className="h-4 w-4" /> {t.layoutReset}</Button>
        </div>
      </div>
    </form>
  );
}

function Blocks<T extends string>({ value, onChange, labels, t }: { value: Block<T>[]; onChange: (v: Block<T>[]) => void; labels: Record<T, string>; t: Dict }) {
  const move = (i: number, by: 1 | -1) => {
    const next = [...value];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    onChange(next);
  };
  const arrow = "flex h-11 w-11 items-center justify-center rounded-md border border-neutral-200 hover:bg-neutral-100 disabled:opacity-30";
  return (
    <ul className="divide-y divide-neutral-100 px-5 py-2">
      {value.map((b, i) => (
        <li key={b.id} className="flex items-center gap-2 py-2">
          <label className={`flex min-h-11 flex-1 items-center gap-3 text-sm ${b.on ? "" : "text-ink-400 line-through"}`}>
            <input type="checkbox" className="h-5 w-5 accent-ink" checked={b.on} onChange={(e) => onChange(value.map((x) => (x.id === b.id ? { ...x, on: e.target.checked } : x)))} />
            {labels[b.id]}
          </label>
          <button type="button" className={arrow} disabled={i === 0} aria-label={`${t.moveUp}: ${labels[b.id]}`} onClick={() => move(i, -1)}><ArrowUp className="h-4 w-4" /></button>
          <button type="button" className={arrow} disabled={i === value.length - 1} aria-label={`${t.moveDown}: ${labels[b.id]}`} onClick={() => move(i, 1)}><ArrowDown className="h-4 w-4" /></button>
        </li>
      ))}
    </ul>
  );
}
