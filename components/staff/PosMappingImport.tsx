"use client";
import { useRef, useState } from "react";
import { FileUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/card";
import { importPosMappings } from "@/lib/actions/settings";
import { missingColumns, readSheetFile } from "@/lib/sheet-client";

export function PosMappingImport() {
  const ref = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<{ tone: "success" | "warn" | "error"; text: string } | null>(null);
  const go = async (f?: File) => {
    if (!f) return;
    try {
      const rows = await readSheetFile(f);
      const miss = missingColumns(rows, ["pos_code", "sku"]);
      if (miss.length) throw new Error(`Missing column(s): ${miss.join(", ")}`);
      const r = await importPosMappings(rows);
      if (!r.ok) throw new Error(r.error);
      setMsg({ tone: r.errors?.length ? "warn" : "success", text: `${r.saved} mappings saved.${r.errors?.length ? " " + r.errors.slice(0, 8).join("; ") : ""}` });
    } catch (e) {
      setMsg({ tone: "error", text: (e as Error).message });
    }
    if (ref.current) ref.current.value = "";
  };
  return (
    <div className="space-y-2">
      <input ref={ref} type="file" accept=".csv,.xlsx" className="hidden" onChange={(e) => go(e.target.files?.[0])} />
      <Button variant="outline" onClick={() => ref.current?.click()}><FileUp className="h-4 w-4" /> Upload POS code mapping (pos_code, sku)</Button>
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
    </div>
  );
}
