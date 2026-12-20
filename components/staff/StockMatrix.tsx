"use client";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/card";
import { saveStock, type StockEdit } from "@/lib/actions/stock";
import type { Dict, Locale } from "@/lib/i18n/dict";
import { pick } from "@/lib/i18n/pick";
import type { Branch, Colour, Size } from "@/lib/types";
import type { StockCell, VariantRow } from "@/lib/staff-data";

/**
 * Stock table for one product: choose a colour, then see Size × Branch.
 * Editors (admin / stock manager) can type new counts; saving uses version
 * checks so two people can't silently overwrite each other.
 */
export function StockMatrix(props: {
  t: Dict; locale: Locale; productId: string; productCode: string;
  colours: Colour[]; sizes: Size[]; branches: Branch[]; variants: VariantRow[]; stock: StockCell[];
  editable: boolean; userBranchId: string | null; initialColour?: string;
}) {
  const { t, locale, colours, sizes, branches, variants, stock, editable } = props;
  const router = useRouter();
  const [pending, start] = useTransition();
  const activeVariants = variants.filter((v) => v.is_active);
  const productColours = colours.filter((c) => activeVariants.some((v) => v.colour_id === c.id));
  const [colourId, setColourId] = useState(
    props.initialColour && productColours.some((c) => c.id === props.initialColour) ? props.initialColour : productColours[0]?.id,
  );
  const [scope, setScope] = useState<"all" | "mine">("all");
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  const cellMap = useMemo(() => new Map(stock.map((c) => [`${c.variant_id}|${c.branch_id}`, c])), [stock]);
  const shownBranches = scope === "mine" && props.userBranchId ? branches.filter((b) => b.id === props.userBranchId) : branches;
  const rows = sizes
    .map((s) => ({ size: s, variant: activeVariants.find((v) => v.colour_id === colourId && v.size_id === s.id) }))
    .filter((r) => r.variant);

  const qty = (variantId: string, branchId: string) => {
    const k = `${variantId}|${branchId}`;
    if (k in draft) return draft[k];
    return String(cellMap.get(k)?.quantity ?? 0);
  };
  const num = (v: string) => (v.trim() === "" ? 0 : Number(v));

  const dirty = Object.entries(draft).filter(([k, v]) => String(cellMap.get(k)?.quantity ?? 0) !== v.trim());
  const save = () => {
    const edits: StockEdit[] = dirty.map(([k, v]) => {
      const [variant_id, branch_id] = k.split("|");
      const cur = cellMap.get(k);
      return { variant_id, branch_id, quantity: num(v), expected_version: cur ? cur.version : null };
    });
    if (edits.some((e) => !Number.isInteger(e.quantity) || e.quantity < 0)) {
      setMsg({ tone: "error", text: "Quantities must be whole numbers, 0 or more." });
      return;
    }
    start(async () => {
      const r = await saveStock(props.productId, props.productCode, edits);
      if (r.ok) {
        setDraft({});
        setMsg({ tone: "success", text: `Saved (${r.changed} changed).` });
      } else {
        setDraft({});
        setMsg({ tone: "error", text: r.error ?? "Save failed" });
      }
      router.refresh();
    });
  };

  if (!productColours.length) return <p className="text-sm text-ink-400">No colour/size variants yet. Add colours and sizes to this product first.</p>;

  const colTotal = (b: Branch) => rows.reduce((sum, r) => sum + num(qty(r.variant!.id, b.id)), 0);
  const grand = shownBranches.reduce((s, b) => s + colTotal(b), 0);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {productColours.map((c) => (
          <button key={c.id} onClick={() => setColourId(c.id)}
            className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm ${c.id === colourId ? "border-ink bg-ink text-white" : "border-neutral-300 hover:border-ink"}`}>
            <span className="h-3 w-3 rounded-full border border-neutral-300" style={{ background: c.hex }} />
            {pick(locale, c.name_en, c.name_km)}
          </button>
        ))}
        {props.userBranchId && (
          <select value={scope} onChange={(e) => setScope(e.target.value as "all" | "mine")} className="ml-auto h-9 rounded-md border border-neutral-300 px-2 text-sm">
            <option value="all">{t.allBranches}</option>
            <option value="mine">{t.myBranch}</option>
          </select>
        )}
      </div>

      <div className="overflow-x-auto rounded-lg border border-neutral-200">
        <table className="w-full min-w-[420px] text-sm">
          <thead className="bg-neutral-50 text-xs uppercase tracking-wide text-ink-400">
            <tr>
              <th className="px-3 py-2 text-left">{t.size}</th>
              {shownBranches.map((b) => <th key={b.id} className="px-3 py-2 text-center">{b.code}<span className="block font-normal normal-case">{pick(locale, b.name_en, b.name_km)}</span></th>)}
              <th className="px-3 py-2 text-center">{t.totalStock}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {rows.map(({ size, variant }) => {
              const rowTotal = shownBranches.reduce((s, b) => s + num(qty(variant!.id, b.id)), 0);
              return (
                <tr key={size.id} className={rowTotal === 0 ? "bg-red-50/40" : ""}>
                  <td className="px-3 py-2 font-medium">{size.label}<span className="block font-mono text-[10px] text-ink-300">{variant!.sku}</span></td>
                  {shownBranches.map((b) => {
                    const k = `${variant!.id}|${b.id}`;
                    const v = qty(variant!.id, b.id);
                    const changed = k in draft && String(cellMap.get(k)?.quantity ?? 0) !== v.trim();
                    return (
                      <td key={b.id} className="px-2 py-1.5 text-center">
                        {editable ? (
                          <input type="number" min={0} step={1} inputMode="numeric" value={v}
                            onChange={(e) => setDraft((d) => ({ ...d, [k]: e.target.value }))}
                            className={`h-9 w-16 rounded border text-center ${changed ? "border-gold bg-gold-100" : "border-neutral-200"} ${num(v) === 0 ? "text-red-600" : ""}`} />
                        ) : (
                          <span className={num(v) === 0 ? "text-red-600" : ""}>{v}</span>
                        )}
                      </td>
                    );
                  })}
                  <td className={`px-3 py-2 text-center font-semibold ${rowTotal === 0 ? "text-red-600" : ""}`}>{rowTotal === 0 ? t.outOfStock : rowTotal}</td>
                </tr>
              );
            })}
          </tbody>
          <tfoot className="bg-neutral-50 font-semibold">
            <tr>
              <td className="px-3 py-2">{t.totalStock}</td>
              {shownBranches.map((b) => <td key={b.id} className="px-3 py-2 text-center">{colTotal(b)}</td>)}
              <td className="px-3 py-2 text-center">{grand}</td>
            </tr>
          </tfoot>
        </table>
      </div>

      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
      {editable && (
        <div className="flex items-center gap-3">
          <Button onClick={save} disabled={pending || dirty.length === 0}>{pending ? t.saving : `${t.save}${dirty.length ? ` (${dirty.length})` : ""}`}</Button>
          {dirty.length > 0 && <Button variant="ghost" onClick={() => setDraft({})}>{t.cancel}</Button>}
        </div>
      )}
    </div>
  );
}
