"use client";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { FileUp, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/card";
import { importStockRows } from "@/lib/actions/stock";
import { missingColumns, readSheetFile } from "@/lib/sheet-client";

export function StockImport() {
  const router = useRouter();
  const ref = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<Record<string, string>[] | null>(null);
  const [file, setFile] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "error" | "success" | "warn"; text: string } | null>(null);

  const choose = async (f?: File) => {
    if (!f) return;
    setMsg(null);
    try {
      const r = await readSheetFile(f);
      const miss = missingColumns(r, ["code", "branch", "quantity"]);
      if (miss.length) throw new Error(`Missing column(s): ${miss.join(", ")}. Download the template to see the format.`);
      setRows(r);
      setFile(f.name);
    } catch (e) {
      setRows(null);
      setMsg({ tone: "error", text: (e as Error).message });
    }
  };

  const run = async () => {
    if (!rows) return;
    setBusy(true);
    const res = await importStockRows(rows, file);
    setBusy(false);
    if (!res.ok || !res.result) return setMsg({ tone: "error", text: res.error ?? "Import failed" });
    const r = res.result;
    setMsg({ tone: r.failed ? "warn" : "success", text: `${r.applied} of ${r.total} rows applied${r.failed ? `, ${r.failed} need attention (see Import history below)` : ""}.` });
    setRows(null);
    if (ref.current) ref.current.value = "";
    router.refresh();
  };

  return (
    <div className="space-y-3">
      <p className="text-sm text-ink-400">
        Upload a CSV/Excel stock count (e.g. exported from your POS). Columns: <code>code</code> (product code, SKU or mapped POS code), <code>colour</code>, <code>size</code>,{" "}
        <code>branch</code> (branch code), <code>quantity</code>, optional <code>as_of</code> (time of the count — older counts never overwrite newer manual edits).{" "}
        <a className="underline" href="/templates/stock-template.csv" download>Download template</a>
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <input ref={ref} type="file" accept=".csv,.xlsx" className="hidden" onChange={(e) => choose(e.target.files?.[0])} />
        <Button variant="outline" onClick={() => ref.current?.click()}><FileUp className="h-4 w-4" /> Choose file</Button>
        {rows && (
          <>
            <span className="text-sm">{file}: <strong>{rows.length}</strong> rows</span>
            <Button onClick={run} disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Import stock</Button>
          </>
        )}
      </div>
      {rows && (
        <div className="overflow-x-auto rounded border border-neutral-200">
          <table className="w-full text-xs">
            <thead className="bg-neutral-50"><tr>{Object.keys(rows[0]).map((h) => <th key={h} className="px-2 py-1 text-left">{h}</th>)}</tr></thead>
            <tbody>{rows.slice(0, 5).map((r, i) => <tr key={i} className="border-t">{Object.values(r).map((v, j) => <td key={j} className="px-2 py-1">{v}</td>)}</tr>)}</tbody>
          </table>
          {rows.length > 5 && <p className="px-2 py-1 text-xs text-ink-400">…and {rows.length - 5} more</p>}
        </div>
      )}
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
    </div>
  );
}
