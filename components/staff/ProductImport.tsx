"use client";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { FileUp, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/card";
import { importProducts } from "@/lib/actions/products";
import { missingColumns, readSheetFile } from "@/lib/sheet-client";

const CHUNK = 500;

export function ProductImport() {
  const router = useRouter();
  const ref = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<Record<string, string>[] | null>(null);
  const [file, setFile] = useState("");
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ created: number; updated: number; errors: { row: number; code: string; message: string }[] } | null>(null);

  const choose = async (f?: File) => {
    if (!f) return;
    setError(null);
    setResult(null);
    try {
      const r = await readSheetFile(f);
      const miss = missingColumns(r, ["code", "name_en", "category"]);
      if (miss.length) throw new Error(`Missing column(s): ${miss.join(", ")}. Download the template to see the format.`);
      setRows(r);
      setFile(f.name);
    } catch (e) {
      setRows(null);
      setError((e as Error).message);
    }
  };

  const run = async () => {
    if (!rows) return;
    const total = { created: 0, updated: 0, errors: [] as { row: number; code: string; message: string }[] };
    for (let i = 0; i < rows.length; i += CHUNK) {
      setProgress(`Importing ${Math.min(i + CHUNK, rows.length)} / ${rows.length}…`);
      const r = await importProducts(rows.slice(i, i + CHUNK), file);
      if (!r.ok) {
        setError(r.error);
        break;
      }
      total.created += r.data!.created;
      total.updated += r.data!.updated;
      total.errors.push(...r.data!.errors.map((e) => ({ ...e, row: e.row + i })));
    }
    setProgress(null);
    setResult(total);
    setRows(null);
    if (ref.current) ref.current.value = "";
    router.refresh();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <input ref={ref} type="file" accept=".csv,.xlsx" className="hidden" onChange={(e) => choose(e.target.files?.[0])} />
        <Button variant="outline" onClick={() => ref.current?.click()}><FileUp className="h-4 w-4" /> Choose CSV or Excel file</Button>
        <a href="/templates/products-template.csv" download className="text-sm underline">Download template</a>
      </div>
      {rows && (
        <>
          <div className="overflow-x-auto rounded border border-neutral-200 bg-white">
            <table className="w-full text-xs">
              <thead className="bg-neutral-50"><tr>{Object.keys(rows[0]).map((h) => <th key={h} className="px-2 py-1 text-left">{h}</th>)}</tr></thead>
              <tbody>{rows.slice(0, 8).map((r, i) => <tr key={i} className="border-t">{Object.values(r).map((v, j) => <td key={j} className="max-w-[200px] truncate px-2 py-1">{v}</td>)}</tr>)}</tbody>
            </table>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm">{file}: <strong>{rows.length}</strong> products</span>
            <Button onClick={run} disabled={!!progress}>{progress ? <><Loader2 className="h-4 w-4 animate-spin" /> {progress}</> : "Import products"}</Button>
          </div>
        </>
      )}
      {error && <Notice tone="error">{error}</Notice>}
      {result && (
        <Notice tone={result.errors.length ? "warn" : "success"}>
          <p><strong>{result.created}</strong> created, <strong>{result.updated}</strong> updated, <strong>{result.errors.length}</strong> with errors.</p>
          {result.errors.length > 0 && (
            <ul className="mt-2 max-h-64 list-disc overflow-y-auto pl-5">
              {result.errors.map((e) => <li key={e.row}>Row {e.row + 1} ({e.code || "no code"}): {e.message}</li>)}
            </ul>
          )}
        </Notice>
      )}
    </div>
  );
}
