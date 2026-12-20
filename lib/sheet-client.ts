"use client";
import Papa from "papaparse";

/** Read a CSV or Excel (.xlsx) file into rows keyed by lower-case header names. */
export async function readSheetFile(file: File): Promise<Record<string, string>[]> {
  const name = file.name.toLowerCase();
  let table: string[][];
  if (name.endsWith(".xlsx")) {
    const { readSheet } = await import("read-excel-file/browser");
    const data = await readSheet(file);
    table = data.map((r) => r.map((c) => (c === null || c === undefined ? "" : c instanceof Date ? c.toISOString() : String(c))));
  } else if (name.endsWith(".csv") || name.endsWith(".txt")) {
    const text = await file.text();
    const parsed = Papa.parse<string[]>(text.replace(/^\uFEFF/, ""), { skipEmptyLines: "greedy" });
    table = parsed.data;
  } else {
    throw new Error("Please choose a .csv or .xlsx file (old .xls: open in Excel and “Save as” .xlsx or CSV).");
  }
  if (table.length < 2) throw new Error("The file has no data rows.");
  const headers = table[0].map((h) => h.trim().toLowerCase().replace(/\s+/g, "_"));
  return table.slice(1)
    .filter((r) => r.some((c) => String(c).trim() !== ""))
    .map((r) => Object.fromEntries(headers.map((h, i) => [h, String(r[i] ?? "").trim()])));
}

export function missingColumns(rows: Record<string, string>[], required: string[]) {
  const have = new Set(Object.keys(rows[0] ?? {}));
  return required.filter((c) => !have.has(c));
}
