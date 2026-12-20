import Link from "next/link";
import { Card, CardHeader, PageHeader } from "@/components/ui/card";
import { BulkImageUpload } from "@/components/staff/BulkImageUpload";
import { LibraryGrid, type LibraryImage } from "@/components/staff/LibraryGrid";
import { Pagination } from "@/components/Pagination";
import { requireStaff } from "@/lib/auth";
import { getDict } from "@/lib/i18n/server";
import { getAllCategories, getColours } from "@/lib/catalog";
import { createClient } from "@/lib/supabase/server";

const PAGE = 48;

export default async function ImagesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireStaff(["admin"]);
  const sp = await searchParams;
  const { t } = await getDict();
  const page = Math.max(1, Number(sp.page) || 1);
  const supabase = await createClient();
  const [colours, categories] = await Promise.all([getColours(), getAllCategories()]);

  let q = supabase.from("product_images")
    .select("id, thumb_path, storage_path, file_name, image_type, product_id, created_at, products(code, category_id)", { count: "exact" })
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE, page * PAGE - 1);
  if (sp.filter === "unlinked") q = q.is("product_id", null);
  if (sp.code) {
    const { data: ps } = await supabase.from("products").select("id").ilike("code", `%${sp.code}%`).limit(200);
    q = q.in("product_id", (ps ?? []).map((p) => p.id).concat("00000000-0000-0000-0000-000000000000"));
  }
  if (sp.category) {
    const { data: ps } = await supabase.from("products").select("id").eq("category_id", sp.category).limit(5000);
    q = q.in("product_id", (ps ?? []).map((p) => p.id).concat("00000000-0000-0000-0000-000000000000"));
  }
  const { data, count } = await q;
  const images: LibraryImage[] = (data ?? []).map((r) => {
    const prod = r.products as unknown as { code: string } | null;
    return { ...r, product_code: prod?.code ?? null } as LibraryImage;
  });
  const tab = (label: string, params: string, active: boolean) => (
    <Link href={`/staff/images${params}`} className={`rounded-full border px-3 py-1.5 text-sm ${active ? "border-ink bg-ink text-white" : "border-neutral-300 bg-white"}`}>{label}</Link>
  );

  return (
    <div className="space-y-6">
      <PageHeader title={t.navImages} description="One central place for all product photos (instead of Facebook albums and Telegram chats)." />
      <Card>
        <CardHeader title="Upload photos" />
        <div className="p-4"><BulkImageUpload colours={colours} /></div>
      </Card>
      <div className="flex flex-wrap items-center gap-2">
        {tab("All", "", !sp.filter && !sp.code && !sp.category)}
        {tab("Unlinked", "?filter=unlinked", sp.filter === "unlinked")}
        <form className="flex gap-2">
          <input name="code" defaultValue={sp.code} placeholder="Search by product code" className="h-9 rounded-md border border-neutral-300 px-3 font-mono text-sm" />
          <select name="category" defaultValue={sp.category ?? ""} className="h-9 rounded-md border border-neutral-300 px-2 text-sm">
            <option value="">{t.allCategories}</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name_en}</option>)}
          </select>
          <button className="h-9 rounded-md bg-ink px-3 text-sm text-white">{t.search}</button>
        </form>
        <span className="ml-auto text-sm text-ink-400">{(count ?? 0).toLocaleString()} photos</span>
      </div>
      {images.length === 0 ? <p className="py-10 text-center text-ink-400">No photos here yet.</p> : <LibraryGrid images={images} />}
      <Pagination page={page} total={count ?? 0} pageSize={PAGE} basePath="/staff/images" params={sp} t={t} />
    </div>
  );
}
