"use client";
import { useRouter } from "next/navigation";
import { Fragment, useMemo, useState, useTransition } from "react";
import { Archive, Loader2, Sparkles, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, Notice } from "@/components/ui/card";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { draftDetails } from "@/lib/actions/draft-details";
import { deleteProduct, saveProduct, setProductStatus, type ProductInput } from "@/lib/actions/products";
import type { Category, Colour, Product, Size } from "@/lib/types";

export function ProductForm({ product, activeColourIds = [], activeSizeIds = [], colourCodes = {}, categories, colours, sizes, categorySizes, hasPhoto = false }: {
  product?: Product; hasPhoto?: boolean; colourCodes?: Record<string, string>; activeColourIds?: string[]; activeSizeIds?: string[];
  categories: Category[]; colours: Colour[]; sizes: Size[]; categorySizes: Record<string, string[]>;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [drafting, startDraft] = useTransition();
  const [toCheck, setToCheck] = useState<string[] | null>(null);
  const [f, setF] = useState<ProductInput>({
    id: product?.id,
    code: product?.code ?? "",
    name_en: product?.name_en ?? "",
    name_km: product?.name_km ?? "",
    category_id: product?.category_id ?? "",
    description_en: product?.description_en ?? "",
    description_km: product?.description_km ?? "",
    features_en: product?.features_en ?? "",
    features_km: product?.features_km ?? "",
    fabric_en: product?.fabric_en ?? "",
    fabric_km: product?.fabric_km ?? "",
    fit_en: product?.fit_en ?? "",
    fit_km: product?.fit_km ?? "",
    care_en: product?.care_en ?? "",
    care_km: product?.care_km ?? "",
    price: product ? Number(product.price) : 0,
    status: product?.status ?? "active",
    is_new_arrival: product?.is_new_arrival ?? true,
    is_featured: product?.is_featured ?? false,
    is_best_seller: product?.is_best_seller ?? false,
    colour_ids: activeColourIds,
    colour_codes: colourCodes,
    size_ids: activeSizeIds,
  });
  const [allSizes, setAllSizes] = useState(false);
  const set = <K extends keyof ProductInput>(k: K, v: ProductInput[K]) => {
    setSaved(false);
    setF((x) => ({ ...x, [k]: v }));
  };
  const toggle = (k: "colour_ids" | "size_ids", id: string) =>
    set(k, f[k].includes(id) ? f[k].filter((x) => x !== id) : [...f[k], id]);

  const sizeOptions = useMemo(() => {
    const ids = categorySizes[f.category_id];
    if (allSizes || !ids?.length) return sizes;
    // keep already-selected sizes visible even if outside the category list
    return sizes.filter((s) => ids.includes(s.id) || f.size_ids.includes(s.id));
  }, [allSizes, categorySizes, f.category_id, f.size_ids, sizes]);

  const onCategory = (id: string) => {
    set("category_id", id);
    // New product: preselect the category's standard sizes
    if (!product && categorySizes[id]) setF((x) => ({ ...x, category_id: id, size_ids: [...categorySizes[id]] }));
  };

  // Fills the form only. Nothing reaches the website until the admin checks the text and saves.
  const writeFromPhoto = () => {
    if (!product) return;
    const text = [f.description_en, f.description_km, f.features_en, f.features_km, f.fabric_en, f.fabric_km, f.fit_en, f.fit_km, f.care_en, f.care_km];
    if (text.some((x) => x.trim()) && !confirm("Replace the description and details in this form with a new draft?")) return;
    setError(null);
    startDraft(async () => {
      const r = await draftDetails(product.id);
      if (!r.ok) return setError(r.error);
      const { to_check, ...fields } = r.draft;
      setSaved(false);
      setF((x) => ({ ...x, ...fields }));
      setToCheck(to_check);
    });
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    start(async () => {
      const r = await saveProduct(f);
      if (!r.ok) return setError(r.error);
      setSaved(true);
      if (!product && r.data) router.push(`/staff/products/${r.data.id}/edit?created=1`);
      else router.refresh();
    });
  };

  const variantsCount = f.colour_ids.length * f.size_ids.length;

  return (
    <form onSubmit={submit} className="space-y-6">
      <Card>
        <CardHeader title="Product information" />
        <div className="grid gap-4 p-5 sm:grid-cols-2">
          <Field label="Product code *" hint="Unique. Capital letters, numbers and dashes, e.g. PL-001">
            <Input value={f.code} onChange={(e) => set("code", e.target.value.toUpperCase())} required pattern={"[A-Za-z0-9][A-Za-z0-9\\-]{1,30}"} className="font-mono" />
          </Field>
          <Field label="Category *">
            <Select value={f.category_id} onChange={(e) => onCategory(e.target.value)} required>
              <option value="">— choose —</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name_en}{c.name_km ? ` / ${c.name_km}` : ""}</option>)}
            </Select>
          </Field>
          <Field label="Name (English) *"><Input value={f.name_en} onChange={(e) => set("name_en", e.target.value)} required /></Field>
          <Field label="Name (Khmer)"><Input value={f.name_km} onChange={(e) => set("name_km", e.target.value)} lang="km" /></Field>
          <Field label="Description (English)"><Textarea value={f.description_en} onChange={(e) => set("description_en", e.target.value)} /></Field>
          <Field label="Description (Khmer)"><Textarea value={f.description_km} onChange={(e) => set("description_km", e.target.value)} lang="km" /></Field>
          <Field label="Selling price *" hint="0 = no price yet: customers see “Price on request” and can’t order it on the website.">
            <Input type="number" min={0} step="0.01" value={Number.isFinite(f.price) ? f.price : ""} onChange={(e) => set("price", e.target.value === "" ? NaN : Number(e.target.value))} required />
          </Field>
          <Field label="Status" hint="Only Active products appear on the public website.">
            <Select value={f.status} onChange={(e) => set("status", e.target.value as ProductInput["status"])}>
              <option value="active">Active</option>
              <option value="draft">Draft (hidden)</option>
              <option value="archived">Archived (hidden)</option>
            </Select>
          </Field>
          <div className="flex flex-wrap gap-5 sm:col-span-2">
            {([["is_new_arrival", "New arrival"], ["is_featured", "Featured"], ["is_best_seller", "Best seller"]] as const).map(([k, label]) => (
              <label key={k} className="flex items-center gap-2 text-sm">
                <input type="checkbox" className="h-4 w-4 accent-ink" checked={f[k]} onChange={(e) => set(k, e.target.checked)} /> {label}
              </label>
            ))}
          </div>
        </div>
      </Card>

      <Card>
        <CardHeader title="Item details" description="Shown on the item page. Empty parts are hidden."
          action={product && (
            <Button type="button" variant="gold" disabled={!hasPhoto || drafting} title={hasPhoto ? undefined : "Add a photo first"} onClick={writeFromPhoto}>
              {drafting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />} {drafting ? "Writing…" : "Write from photo"}
            </Button>
          )} />
        <div className="grid gap-4 p-5 sm:grid-cols-2">
          {!product && <p className="text-sm text-ink-400 sm:col-span-2">Save the product and add one photo. Then these can be written from the photo for you to check.</p>}
          {toCheck && (
            <div className="sm:col-span-2">
              <Notice tone="warn">
                <p className="font-medium">This is a draft. Check it, then save.</p>
                {toCheck.length > 0 && <ul className="mt-1 list-disc pl-5">{toCheck.map((x) => <li key={x}>{x}</li>)}</ul>}
              </Notice>
            </div>
          )}
          {([["features", "Details", "One per line"], ["fabric", "Fabric", "Copy it from the label, e.g. Cotton 98%, elastane 2%"], ["fit", "Size & fit", ""], ["care", "Care", "Copy it from the label"]] as const).map(([k, label, hint]) => (
            <Fragment key={k}>
              <Field label={`${label} (English)`} hint={hint || undefined}><Textarea value={f[`${k}_en`]} onChange={(e) => set(`${k}_en`, e.target.value)} /></Field>
              <Field label={`${label} (Khmer)`}><Textarea value={f[`${k}_km`]} onChange={(e) => set(`${k}_km`, e.target.value)} lang="km" /></Field>
            </Fragment>
          ))}
        </div>
      </Card>

      <Card>
        <CardHeader title="Colours & sizes" description={`Each colour × size combination is tracked separately — ${variantsCount} combination(s).`} />
        <div className="space-y-5 p-5">
          <div>
            <p className="mb-2 text-xs font-medium uppercase tracking-wide text-ink-400">Colours</p>
            <div className="flex flex-wrap gap-2">
              {colours.map((c) => (
                <button type="button" key={c.id} onClick={() => toggle("colour_ids", c.id)}
                  className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm ${f.colour_ids.includes(c.id) ? "border-ink bg-ink text-white" : "border-neutral-300"}`}>
                  <span className="h-3 w-3 rounded-full border border-neutral-300" style={{ background: c.hex }} /> {c.name_en}
                </button>
              ))}
              <a href="/staff/colours" target="_blank" className="self-center text-xs text-ink-400 underline">+ add colour</a>
            </div>
            {f.colour_ids.length > 0 && (
              <div className="mt-4 rounded-lg border border-neutral-200 p-4">
                <p className="text-xs font-medium uppercase tracking-wide text-ink-400">Code for each colour (optional)</p>
                <p className="mb-3 mt-1 text-xs text-ink-400">The code on the label for that colour, e.g. Black = 2202-16. Customers see it when they tap the colour, and can search by it. <span lang="km">លេខកូដតាមពណ៌នីមួយៗ</span></p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {colours.filter((c) => f.colour_ids.includes(c.id)).map((c) => (
                    <label key={c.id} className="flex items-center gap-2 text-sm">
                      <span className="h-3 w-3 shrink-0 rounded-full border border-neutral-300" style={{ background: c.hex }} />
                      <span className="w-24 shrink-0 truncate">{c.name_en}</span>
                      <Input value={f.colour_codes[c.id] ?? ""} placeholder={f.code || "2202-16"} className="h-9 font-mono"
                        pattern={"[A-Za-z0-9][A-Za-z0-9\\-]{1,30}"}
                        onChange={(e) => set("colour_codes", { ...f.colour_codes, [c.id]: e.target.value.toUpperCase() })} />
                    </label>
                  ))}
                </div>
              </div>
            )}
          </div>
          <div>
            <div className="mb-2 flex items-center justify-between">
              <p className="text-xs font-medium uppercase tracking-wide text-ink-400">Sizes</p>
              <label className="flex items-center gap-1 text-xs text-ink-400">
                <input type="checkbox" checked={allSizes} onChange={(e) => setAllSizes(e.target.checked)} /> show all sizes
              </label>
            </div>
            <div className="flex flex-wrap gap-2">
              {sizeOptions.map((s) => (
                <button type="button" key={s.id} onClick={() => toggle("size_ids", s.id)}
                  className={`min-w-[48px] rounded-md border px-3 py-1.5 text-sm ${f.size_ids.includes(s.id) ? "border-ink bg-ink text-white" : "border-neutral-300"}`}>
                  {s.label}
                </button>
              ))}
            </div>
          </div>
          {product && <p className="text-xs text-ink-400">Removing a colour or size hides those combinations but keeps their stock history.</p>}
        </div>
      </Card>

      {error && <Notice tone="error">{error}</Notice>}
      {saved && <Notice tone="success">Saved.</Notice>}

      <div className="flex flex-wrap items-center gap-3">
        <Button disabled={pending} size="lg">{pending ? "Saving…" : product ? "Save changes" : "Create product"}</Button>
        {product && product.status !== "archived" && (
          <Button type="button" variant="outline" disabled={pending} onClick={() => start(async () => {
            const r = await setProductStatus(product.id, "archived");
            if (!r.ok) setError(r.error); else router.refresh();
          })}><Archive className="h-4 w-4" /> Archive</Button>
        )}
        {product && (
          <Button type="button" variant="ghost" className="text-red-600 hover:bg-red-50" disabled={pending} onClick={() => {
            if (!confirm(`Permanently delete ${product.code}, its colour/size variants and stock records? Photos will stay in the Image Library. This cannot be undone. (Tip: Archive keeps everything.)`)) return;
            start(async () => {
              const r = await deleteProduct(product.id);
              if (!r.ok) setError(r.error); else router.push("/staff/products?stock=any");
            });
          }}><Trash2 className="h-4 w-4" /> Delete</Button>
        )}
      </div>
    </form>
  );
}
