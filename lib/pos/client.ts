import "server-only";

/**
 * POS integration — STRUCTURE ONLY.
 *
 * No POS API is implemented here on purpose: the POS vendor's API documentation and
 * credentials are needed first. When you have them:
 *   1. Set POS_API_BASE_URL and POS_API_KEY in the environment.
 *   2. Implement `fetchStockSnapshot()` to return the POS stock as PosStockRow[].
 *   3. Call `syncFromPos()` from a scheduled job (e.g. Vercel Cron → /api/pos/sync).
 *      It feeds the same `import_stock` database function used by CSV imports, so
 *      code mapping, duplicate protection, conflict checks and error logging all apply.
 */

export interface PosStockRow {
  code: string;        // POS item code (mapped via pos_product_mappings) or website SKU
  branch: string;      // website branch code, e.g. BR-A (map POS store ids to these)
  quantity: number;
  as_of: string;       // ISO timestamp of the POS count
  colour?: string;
  size?: string;
}

export function posStatus() {
  return { configured: Boolean(process.env.POS_API_BASE_URL && process.env.POS_API_KEY) };
}

export async function fetchStockSnapshot(): Promise<PosStockRow[]> {
  if (!posStatus().configured) throw new Error("POS is not configured (POS_API_BASE_URL / POS_API_KEY).");
  throw new Error("POS connector not implemented yet — needs the POS vendor's API documentation.");
}
