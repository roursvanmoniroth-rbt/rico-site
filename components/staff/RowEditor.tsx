"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/card";
import { deleteRow, saveRow, type RefTable } from "@/lib/actions/reference";

export interface Column {
  key: string; label: string; type?: "text" | "number" | "color" | "checkbox" | "textarea";
  placeholder?: string; width?: string; mono?: boolean; required?: boolean; lang?: string;
}

type Row = Record<string, unknown> & { id: string };

/** Simple add / edit / delete table for reference data (categories, colours, sizes, branches). */
export function RowEditor({ table, columns, rows, defaults, extra }: {
  table: RefTable; columns: Column[]; rows: Row[]; defaults: Record<string, unknown>;
  extra?: (row: Row) => React.ReactNode;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [draft, setDraft] = useState<Record<string, unknown>>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const labelKey = columns[0].key;

  const begin = (row?: Row) => {
    setError(null);
    setEditing(row ? row.id : "new");
    setDraft(row ? { ...row } : { ...defaults });
  };
  const save = () =>
    start(async () => {
      const r = await saveRow(table, draft);
      if (!r.ok) return setError(r.error ?? "Failed");
      setEditing(null);
      router.refresh();
    });
  const remove = (row: Row) => {
    if (!confirm(`Delete "${row[labelKey]}"?`)) return;
    start(async () => {
      const r = await deleteRow(table, row.id, String(row[labelKey]));
      if (!r.ok) setError(r.error ?? "Failed");
      router.refresh();
    });
  };

  const input = (c: Column) => {
    const v = draft[c.key];
    const cls = "h-9 w-full rounded border border-neutral-300 px-2 text-sm";
    if (c.type === "checkbox") return <input type="checkbox" className="h-4 w-4 accent-ink" checked={Boolean(v)} onChange={(e) => setDraft({ ...draft, [c.key]: e.target.checked })} />;
    if (c.type === "color")
      return (
        <div className="flex items-center gap-2">
          <input type="color" value={String(v ?? "#cccccc")} onChange={(e) => setDraft({ ...draft, [c.key]: e.target.value })} className="h-9 w-10 rounded border border-neutral-300" />
          <input value={String(v ?? "")} onChange={(e) => setDraft({ ...draft, [c.key]: e.target.value })} className={`${cls} w-24 font-mono`} />
        </div>
      );
    if (c.type === "textarea") return <textarea value={String(v ?? "")} onChange={(e) => setDraft({ ...draft, [c.key]: e.target.value })} className={`${cls} h-16 py-1`} />;
    return (
      <input type={c.type === "number" ? "number" : "text"} value={String(v ?? "")} placeholder={c.placeholder} lang={c.lang}
        onChange={(e) => setDraft({ ...draft, [c.key]: c.type === "number" ? Number(e.target.value) : e.target.value })}
        className={`${cls} ${c.mono ? "font-mono" : ""}`} />
    );
  };

  const display = (c: Column, row: Row) => {
    const v = row[c.key];
    if (c.type === "checkbox") return v ? "Yes" : "No";
    if (c.type === "color") return <span className="inline-flex items-center gap-2"><span className="h-4 w-4 rounded-full border" style={{ background: String(v) }} /><span className="font-mono text-xs">{String(v)}</span></span>;
    return <span className={c.mono ? "font-mono" : ""}>{String(v ?? "")}</span>;
  };

  const editRow = (key: string) => (
    <tr key={key} className="bg-gold-100/40 align-top">
      {columns.map((c) => <td key={c.key} className="px-3 py-2" style={{ width: c.width }}>{input(c)}</td>)}
      <td className="whitespace-nowrap px-3 py-2 text-right">
        <Button size="sm" onClick={save} disabled={pending}>Save</Button>{" "}
        <Button size="sm" variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
      </td>
    </tr>
  );

  return (
    <div className="space-y-3">
      {error && <Notice tone="error">{error}</Notice>}
      <div className="overflow-x-auto rounded-lg border border-neutral-200 bg-white">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-neutral-50 text-left text-xs uppercase tracking-wide text-ink-400">
            <tr>{columns.map((c) => <th key={c.key} className="px-3 py-2">{c.label}</th>)}<th /></tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {editing === "new" && editRow("new")}
            {rows.map((row) =>
              editing === row.id ? editRow(row.id) : (
                <tr key={row.id}>
                  {columns.map((c) => <td key={c.key} className="px-3 py-2">{display(c, row)}</td>)}
                  <td className="whitespace-nowrap px-3 py-2 text-right">
                    {extra?.(row)}
                    <button onClick={() => begin(row)} className="rounded p-1.5 hover:bg-neutral-100" title="Edit"><Pencil className="h-4 w-4" /></button>
                    <button onClick={() => remove(row)} className="rounded p-1.5 text-red-600 hover:bg-red-50" title="Delete"><Trash2 className="h-4 w-4" /></button>
                  </td>
                </tr>
              ),
            )}
          </tbody>
        </table>
      </div>
      {editing === null && <Button onClick={() => begin()} variant="outline"><Plus className="h-4 w-4" /> Add</Button>}
    </div>
  );
}
