import Link from "next/link";
import type { Dict } from "@/lib/i18n/dict";

export function Pagination({ page, total, pageSize, basePath, params, t }: {
  page: number; total: number; pageSize: number; basePath: string;
  params: Record<string, string | string[] | undefined>; t: Dict;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  const href = (p: number) => {
    const u = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (typeof v === "string" && v && k !== "page") u.set(k, v);
    if (p > 1) u.set("page", String(p));
    return `${basePath}?${u.toString()}`;
  };
  const btn = "inline-flex h-10 items-center rounded-md border border-neutral-300 px-4 text-sm hover:border-ink";
  return (
    <nav className="mt-10 flex items-center justify-center gap-3" aria-label="Pagination">
      {page > 1 ? <Link className={btn} href={href(page - 1)}>{t.previous}</Link> : <span className={`${btn} opacity-40`}>{t.previous}</span>}
      <span className="text-sm text-ink-400">{t.page} {page} {t.of} {pages}</span>
      {page < pages ? <Link className={btn} href={href(page + 1)}>{t.next}</Link> : <span className={`${btn} opacity-40`}>{t.next}</span>}
    </nav>
  );
}
