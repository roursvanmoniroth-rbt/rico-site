"use client";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { Images, Loader2, RefreshCw, Star, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/card";
import { Field, Textarea } from "@/components/ui/input";
import { deleteImages, registerImages, replaceImageFile, setPrimaryImage, updateImage } from "@/lib/actions/products";
import { pool, uploadProductImage } from "@/lib/image-client";
import { imageUrl } from "@/lib/format";
import type { Colour, ImageType, ProductImage } from "@/lib/types";

export const IMAGE_TYPES: { value: ImageType; label: string }[] = [
  { value: "front", label: "Front view" },
  { value: "back", label: "Back view" },
  { value: "side", label: "Side view" },
  { value: "fabric", label: "Fabric close-up" },
  { value: "detail", label: "Detail" },
  { value: "colour", label: "Colour variation" },
  { value: "other", label: "Other" },
];

/** Upload / replace / delete / reorder photos for one product. */
export function ImageManager({ productId, productCode, images, colours }: { productId: string; productCode: string; images: ProductImage[]; colours: Colour[] }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const detailInput = useRef<HTMLInputElement>(null);
  const replaceInput = useRef<HTMLInputElement>(null);
  const [replacing, setReplacing] = useState<string | null>(null);
  const [colourForUpload, setColourForUpload] = useState<string>("");
  const [typeForUpload, setTypeForUpload] = useState<ImageType>("front");
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const upload = async (files: FileList | null, type: ImageType) => {
    if (!files?.length) return;
    setError(null);
    const list = Array.from(files);
    setProgress(`Uploading 0 / ${list.length}…`);
    try {
      const uploaded = await pool(list, 3, (f) => uploadProductImage(f, `products/${productCode}`), (n) => setProgress(`Uploading ${n} / ${list.length}…`));
      const r = await registerImages(uploaded.map((u) => ({ ...u, product_id: productId, colour_id: colourForUpload || null, image_type: type })));
      if (!r.ok) setError(r.error);
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setProgress(null);
      if (input.current) input.current.value = "";
      if (detailInput.current) detailInput.current.value = "";
    }
  };

  const replace = async (files: FileList | null) => {
    const id = replacing;
    if (!files?.[0] || !id) return;
    setProgress("Replacing…");
    try {
      const u = await uploadProductImage(files[0], `products/${productCode}`);
      const r = await replaceImageFile(id, u);
      if (!r.ok) setError(r.error);
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setProgress(null);
      setReplacing(null);
      if (replaceInput.current) replaceInput.current.value = "";
    }
  };

  const act = (fn: () => Promise<{ ok: boolean; error?: string }>) =>
    start(async () => {
      const r = await fn();
      if (!r.ok) setError(r.error ?? "Failed");
      router.refresh();
    });

  // Same rule as the item page: the main photo stays in the gallery whatever its type
  const isDetail = (i: ProductImage) => !i.is_primary && (i.image_type === "detail" || i.image_type === "fabric");
  const details = images.filter(isDetail);
  const gallery = images.filter((i) => !isDetail(i));

  const controls = (img: ProductImage) => (
    <>
      <select className="h-8 w-full rounded border border-neutral-200 px-1 text-xs" value={img.image_type} disabled={pending}
        onChange={(e) => act(() => updateImage(img.id, { image_type: e.target.value as ImageType }))}>
        {IMAGE_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
      </select>
      <select className="h-8 w-full rounded border border-neutral-200 px-1 text-xs" value={img.colour_id ?? ""} disabled={pending}
        onChange={(e) => act(() => updateImage(img.id, { colour_id: e.target.value || null }))}>
        <option value="">All colours</option>
        {colours.map((c) => <option key={c.id} value={c.id}>{c.name_en}</option>)}
      </select>
      <div className="flex justify-between">
        <button type="button" title="Set as main photo" disabled={pending || img.is_primary} onClick={() => act(() => setPrimaryImage(img.id, productId))} className="rounded p-1.5 hover:bg-neutral-100 disabled:opacity-30"><Star className="h-4 w-4" /></button>
        <button type="button" title="Replace file" disabled={pending} onClick={() => { setReplacing(img.id); replaceInput.current?.click(); }} className="rounded p-1.5 hover:bg-neutral-100"><RefreshCw className="h-4 w-4" /></button>
        <button type="button" title="Unlink (keep in library)" disabled={pending} onClick={() => act(() => updateImage(img.id, { product_id: null }))} className="rounded p-1.5 text-xs hover:bg-neutral-100">Unlink</button>
        <button type="button" title="Delete" disabled={pending} onClick={() => confirm("Delete this photo permanently?") && act(() => deleteImages([img.id]))} className="rounded p-1.5 text-red-600 hover:bg-red-50"><Trash2 className="h-4 w-4" /></button>
      </div>
    </>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3 rounded-lg border border-dashed border-neutral-300 bg-neutral-50 p-4">
        <label className="text-xs text-ink-400">
          Photo type
          <select className="mt-1 block h-10 rounded-md border border-neutral-300 px-2 text-sm text-ink" value={typeForUpload} onChange={(e) => setTypeForUpload(e.target.value as ImageType)}>
            {IMAGE_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
        </label>
        <label className="text-xs text-ink-400">
          Colour (optional)
          <select className="mt-1 block h-10 rounded-md border border-neutral-300 px-2 text-sm text-ink" value={colourForUpload} onChange={(e) => setColourForUpload(e.target.value)}>
            <option value="">All colours</option>
            {colours.map((c) => <option key={c.id} value={c.id}>{c.name_en}</option>)}
          </select>
        </label>
        <input ref={input} type="file" accept="image/*,.jfif,.heic,.heif" multiple className="hidden" onChange={(e) => upload(e.target.files, typeForUpload)} />
        <input ref={detailInput} type="file" accept="image/*,.jfif,.heic,.heif" multiple className="hidden" onChange={(e) => upload(e.target.files, "detail")} />
        <Button type="button" onClick={() => input.current?.click()} disabled={!!progress}>
          {progress ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />} {progress ?? "Upload photos"}
        </Button>
        <Button type="button" variant="outline" onClick={() => detailInput.current?.click()} disabled={!!progress}><Images className="h-4 w-4" /> Add detail pictures</Button>
        <p className="w-full text-xs text-ink-400"><strong>Detail pictures</strong> (types “Detail” and “Fabric close-up”) show large under the item when a customer opens it. After uploading, write a description beside each one below. Other types show in the photo gallery at the top. <span lang="km">រូបភាពលម្អិតបង្ហាញធំៗនៅខាងក្រោមទំនិញ។</span></p>
        <p className="w-full text-xs text-ink-400">Photos are resized on your device (max 1600px) and a thumbnail is created automatically. Works from phone camera rolls.</p>
      </div>
      <input ref={replaceInput} type="file" accept="image/*" className="hidden" onChange={(e) => replace(e.target.files)} />

      {error && <Notice tone="error">{error}</Notice>}
      {images.length === 0 ? (
        <p className="text-sm text-ink-400">No photos yet.</p>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {gallery.map((img) => (
            <div key={img.id} className={`overflow-hidden rounded-lg border ${img.is_primary ? "border-gold ring-1 ring-gold" : "border-neutral-200"} bg-white`}>
              <div className="relative aspect-[4/5] bg-neutral-100">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={imageUrl(img.thumb_path)!} alt="" loading="lazy" className="h-full w-full bg-white object-contain" />
                {img.is_primary && <span className="absolute left-2 top-2 rounded bg-gold px-2 py-0.5 text-[10px] font-medium uppercase text-white">Main</span>}
              </div>
              <div className="space-y-2 p-2">
                {controls(img)}
              </div>
            </div>
          ))}
        </div>
      )}

      {details.length > 0 && (
        <div className="space-y-3 border-t border-neutral-200 pt-5">
          <h3 className="font-medium">Detail pictures and their descriptions <span lang="km" className="font-normal text-ink-400">រូបភាពលម្អិត និងការពិពណ៌នា</span></h3>
          {details.map((img) => (
            <div key={img.id} className="grid gap-4 rounded-lg border border-neutral-200 bg-white p-3 sm:grid-cols-[180px_minmax(0,1fr)]">
              <div className="space-y-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={imageUrl(img.thumb_path)!} alt="" loading="lazy" className="aspect-[4/5] w-full bg-neutral-100 object-contain" />
                {controls(img)}
              </div>
              <PictureText img={img} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** The description customers read under one detail picture. */
function PictureText({ img }: { img: ProductImage }) {
  const router = useRouter();
  const [en, setEn] = useState(img.caption_en);
  const [km, setKm] = useState(img.caption_km);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const changed = en !== img.caption_en || km !== img.caption_km;
  const save = () =>
    start(async () => {
      const r = await updateImage(img.id, { caption_en: en.trim(), caption_km: km.trim() });
      setError(r.ok ? null : r.error);
      if (!r.ok) return;
      setEn(en.trim());
      setKm(km.trim());
      router.refresh();
    });
  return (
    <div className="space-y-3">
      <Field label="Description of this picture (English)"><Textarea value={en} maxLength={1000} onChange={(e) => setEn(e.target.value)} /></Field>
      <Field label="Description of this picture (Khmer)" hint="Left empty, Khmer customers see the English text."><Textarea value={km} maxLength={1000} onChange={(e) => setKm(e.target.value)} lang="km" /></Field>
      {error && <Notice tone="error">{error}</Notice>}
      <Button type="button" onClick={save} disabled={pending || !changed}>
        {pending ? "Saving…" : changed || !(en || km) ? "Save description" : "Saved"}
      </Button>
    </div>
  );
}
