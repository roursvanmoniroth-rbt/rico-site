"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/card";
import { setCategorySizes } from "@/lib/actions/reference";
import type { Category, Size } from "@/lib/types";

export function CategorySizeMatrix({ categories, sizes, map }: { categories: Category[]; sizes: Size[]; map: Record<string, string[]> }) {
  const router = useRouter();
  const [state, setState] = useState<Record<string, string[]>>(map);
  const [dirty, setDirty] = useState<Set<string>>(new Set());
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const toggle = (c: string, s: string) => {
    setState((x) => ({ ...x, [c]: x[c]?.includes(s) ? x[c].filter((i) => i !== s) : [...(x[c] ?? []), s] }));
    setDirty((d) => new Set(d).add(c));
  };
  const save = () =>
    start(async () => {
      for (const c of dirty) {
        const r = await setCategorySizes(c, state[c] ?? []);
        if (!r.ok) return setMsg(r.error ?? "Failed");
      }
      setDirty(new Set());
      setMsg("Saved.");
      router.refresh();
    });
  return (
    <div className="space-y-3">
      <div className="overflow-x-auto rounded-lg border border-neutral-200 bg-white">
        <table className="text-sm">
          <thead className="bg-neutral-50 text-xs text-ink-400">
            <tr>
              <th className="sticky left-0 bg-neutral-50 px-3 py-2 text-left">Category</th>
              {sizes.map((s) => <th key={s.id} className="px-2 py-2 text-center font-medium">{s.label}</th>)}
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {categories.map((c) => (
              <tr key={c.id} className={dirty.has(c.id) ? "bg-gold-100/40" : ""}>
                <td className="sticky left-0 whitespace-nowrap bg-white px-3 py-2 font-medium">{c.name_en}</td>
                {sizes.map((s) => (
                  <td key={s.id} className="px-2 py-2 text-center">
                    <input type="checkbox" className="h-4 w-4 accent-ink" checked={state[c.id]?.includes(s.id) ?? false} onChange={() => toggle(c.id, s.id)} aria-label={`${c.name_en} ${s.label}`} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {msg && <Notice tone={msg === "Saved." ? "success" : "error"}>{msg}</Notice>}
      <Button onClick={save} disabled={pending || dirty.size === 0}>{pending ? "Saving…" : `Save size options${dirty.size ? ` (${dirty.size})` : ""}`}</Button>
    </div>
  );
}
