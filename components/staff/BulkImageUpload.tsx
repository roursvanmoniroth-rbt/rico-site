"use client";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { ImagePlus, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/card";
import { productCodeIndex, registerImages } from "@/lib/actions/products";
import { parseImageFileName, pool, uploadProductImage } from "@/lib/image-client";
import type { Colour } from "@/lib/types";

interface Planned { file: File; productId: string | null; code: string | null; colourId: string | null; imageType: string }

/**
 * Drop many photos at once. File names starting with a product code are linked
 * automatically: "PL-001.jpg", "PL-001_back.jpg", "PL-001_BLK_front.jpg", "PL-001 (2).jpg".
 * Anything unmatched lands in the library as "unlinked" to assign later.
 */
export function BulkImageUpload({ colours }: { colours: Colour[] }) {
  const router = useRouter();
  const ref = useRef<HTMLInputElement>(null);
  const [plan, setPlan] = useState<Planned[] | null>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ tone: "success" | "error" | "warn"; text: string } | null>(null);

  const choose = async (files: FileList | null) => {
    if (!files?.length) return;
    setMsg(null);
    setProgress("Matching file names to product codes…");
    try {
      const idx = await productCodeIndex();
      const codes = new Map(idx.map((p) => [p.code, p.id]));
      const colourCodes = new Map(colours.flatMap((c) => [[c.code, c.id], [c.name_en.toUpperCase().replace(/\s+/g, ""), c.id]] as [string, string][]));
      setPlan(Array.from(files).filter((f) => f.type.startsWith("image/") || /\.(jpe?g|jfif|png|webp|heic|heif)$/i.test(f.name))
        .map((f) => ({ file: f, ...parseImageFileName(f.name, codes, colourCodes) })));
    } catch (e) {
      setMsg({ tone: "error", text: (e as Error).message });
    } finally {
      setProgress(null);
    }
  };

  const run = async () => {
    if (!plan) return;
    const failed: string[] = [];
    let saved = 0;
    // Upload in batches so a dropped connection doesn't lose everything
    for (let i = 0; i < plan.length; i += 20) {
      const batch = plan.slice(i, i + 20);
      const uploaded = await pool(batch, 3, async (p) => {
        try {
          return { p, u: await uploadProductImage(p.file, p.code ? `products/${p.code}` : "library") };
        } catch (e) {
          failed.push(`${p.file.name} (${(e as Error).message})`);
          return null;
        }
      }, (n) => setProgress(`Uploading ${i + n} / ${plan.length}…`));
      const ok = uploaded.filter(Boolean) as { p: Planned; u: Awaited<ReturnType<typeof uploadProductImage>> }[];
      if (ok.length) {
        const r = await registerImages(ok.map(({ p, u }) => ({ ...u, product_id: p.productId, colour_id: p.colourId, image_type: p.imageType as never })));
        if (!r.ok) failed.push(...ok.map((o) => o.p.file.name));
        else saved += ok.length;
      }
    }
    setProgress(null);
    setPlan(null);
    if (ref.current) ref.current.value = "";
    setMsg(failed.length
      ? { tone: "warn", text: `${saved} uploaded. ${failed.length} failed: ${failed.slice(0, 10).join(", ")}${failed.length > 10 ? "…" : ""}` }
      : { tone: "success", text: `${saved} photo(s) uploaded.` });
    router.refresh();
  };

  const matched = plan?.filter((p) => p.productId).length ?? 0;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <input ref={ref} type="file" multiple accept="image/*,.jfif,.heic,.heif" className="hidden" onChange={(e) => choose(e.target.files)} />
        <Button onClick={() => ref.current?.click()} disabled={!!progress}><ImagePlus className="h-4 w-4" /> Select photos (computer or phone)</Button>
        {progress && <span className="flex items-center gap-2 text-sm text-ink-400"><Loader2 className="h-4 w-4 animate-spin" /> {progress}</span>}
      </div>
      <p className="text-xs text-ink-400">
        Tip: name files with the product code to link them automatically — <code>PL-001.jpg</code>, <code>PL-001_back.jpg</code>, <code>PL-001_BLK_front.jpg</code> (colour code + view: front, back, side, fabric, detail).
      </p>
      {plan && (
        <div className="rounded-lg border border-neutral-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 px-4 py-3 text-sm">
            <span><strong>{plan.length}</strong> photos · <strong className="text-emerald-700">{matched}</strong> matched to products · <strong className="text-amber-700">{plan.length - matched}</strong> will be unlinked</span>
            <div className="flex gap-2">
              <Button variant="ghost" size="sm" onClick={() => setPlan(null)}>Cancel</Button>
              <Button size="sm" onClick={run} disabled={!!progress}>Upload {plan.length}</Button>
            </div>
          </div>
          <ul className="max-h-72 divide-y divide-neutral-100 overflow-y-auto text-sm">
            {plan.map((p, i) => (
              <li key={i} className="flex justify-between gap-3 px-4 py-1.5">
                <span className="truncate">{p.file.name}</span>
                <span className={`shrink-0 font-mono text-xs ${p.code ? "text-emerald-700" : "text-amber-700"}`}>
                  {p.code ? `${p.code}${p.colourId ? " · " + colours.find((c) => c.id === p.colourId)?.code : ""} · ${p.imageType}` : "unlinked"}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
    </div>
  );
}
