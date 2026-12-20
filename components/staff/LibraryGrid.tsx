"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, Notice } from "@/components/ui/card";
import { deleteImages, productCodeIndex, updateImage } from "@/lib/actions/products";
import { imageUrl } from "@/lib/format";
import { Dialog } from "@/components/ui/dialog";

export interface LibraryImage { id: string; thumb_path: string; storage_path: string; file_name: string; image_type: string; product_id: string | null; product_code: string | null; created_at: string }

export function LibraryGrid({ images }: { images: LibraryImage[] }) {
  const router = useRouter();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [preview, setPreview] = useState<LibraryImage | null>(null);
  const [linkCode, setLinkCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const toggle = (id: string) => setSelected((s) => {
    const n = new Set(s);
    if (n.has(id)) n.delete(id); else n.add(id);
    return n;
  });

  const link = () =>
    start(async () => {
      setError(null);
      const idx = await productCodeIndex();
      const p = idx.find((x) => x.code === linkCode.trim().toUpperCase());
      if (!p) return setError(`No product with code ${linkCode}`);
      for (const id of selected) {
        const r = await updateImage(id, { product_id: p.id });
        if (!r.ok) return setError(r.error ?? "Failed");
      }
      setSelected(new Set());
      setLinkCode("");
      router.refresh();
    });

  const remove = () => {
    if (!confirm(`Permanently delete ${selected.size} photo(s)?`)) return;
    start(async () => {
      const r = await deleteImages([...selected]);
      if (!r.ok) setError(r.error ?? "Failed");
      setSelected(new Set());
      router.refresh();
    });
  };

  return (
    <div className="space-y-3">
      {selected.size > 0 && (
        <div className="sticky top-16 z-10 flex flex-wrap items-center gap-2 rounded-lg border border-ink bg-white p-3 shadow-sm">
          <span className="text-sm font-medium">{selected.size} selected</span>
          <input value={linkCode} onChange={(e) => setLinkCode(e.target.value)} placeholder="Product code, e.g. PL-001" className="h-9 rounded-md border border-neutral-300 px-2 font-mono text-sm" />
          <Button size="sm" onClick={link} disabled={pending || !linkCode}>Link to product</Button>
          <Button size="sm" variant="danger" onClick={remove} disabled={pending}><Trash2 className="h-4 w-4" /> Delete</Button>
          <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>Clear</Button>
        </div>
      )}
      {error && <Notice tone="error">{error}</Notice>}
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6 xl:grid-cols-8">
        {images.map((img) => (
          <div key={img.id} className={`relative overflow-hidden rounded border bg-white ${selected.has(img.id) ? "border-ink ring-2 ring-ink" : "border-neutral-200"}`}>
            <button className="block aspect-square w-full bg-neutral-100" onClick={() => setPreview(img)}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={imageUrl(img.thumb_path)!} alt={img.file_name} loading="lazy" className="h-full w-full bg-white object-contain" />
            </button>
            <input type="checkbox" checked={selected.has(img.id)} onChange={() => toggle(img.id)} className="absolute left-1.5 top-1.5 h-4 w-4 accent-ink" aria-label={`Select ${img.file_name}`} />
            <div className="p-1.5 text-[11px]">
              {img.product_code ? <Badge tone="green" className="font-mono">{img.product_code}</Badge> : <Badge tone="amber">unlinked</Badge>}
              <p className="mt-0.5 truncate text-ink-400" title={img.file_name}>{img.file_name}</p>
            </div>
          </div>
        ))}
      </div>
      <Dialog open={!!preview} onClose={() => setPreview(null)} title={preview?.file_name ?? ""} wide>
        {preview && (
          <div className="space-y-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={imageUrl(preview.storage_path)!} alt="" className="mx-auto max-h-[70vh]" />
            <p className="text-center text-sm text-ink-400">{preview.product_code ?? "Not linked"} · {preview.image_type}</p>
          </div>
        )}
      </Dialog>
    </div>
  );
}
