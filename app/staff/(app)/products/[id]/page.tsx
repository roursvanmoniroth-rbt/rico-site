import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Pencil, ExternalLink } from "lucide-react";
import { Badge, Card, CardHeader, Notice } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StockMatrix } from "@/components/staff/StockMatrix";
import { ShareButton } from "@/components/ShareDialog";
import { ProductGallery } from "@/components/public/ProductGallery";
import { requireStaff, can } from "@/lib/auth";
import { getDict } from "@/lib/i18n/server";
import { getPublicSettings } from "@/lib/settings";
import { getAllCategories, getBranches, getColours, getSizes } from "@/lib/catalog";
import { getStaffProduct } from "@/lib/staff-data";
import { formatPrice, imageUrl, productUrl } from "@/lib/format";
import { pick } from "@/lib/i18n/pick";

export default async function StaffProductDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ colour?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireStaff();
  const [{ t, locale }, settings, data, colours, sizes, branches, categories] = await Promise.all([
    getDict(), getPublicSettings(), getStaffProduct(id), getColours(), getSizes(), getBranches(), getAllCategories(),
  ]);
  if (!data) notFound();
  const { product: p, variants, images, stock } = data;
  const cat = categories.find((c) => c.id === p.category_id);
  const colourId = sp.colour;
  const colour = colours.find((c) => c.id === colourId);
  const shownImages = (colourId ? [...images.filter((i) => i.colour_id === colourId), ...images.filter((i) => i.colour_id !== colourId)] : images);
  const price = formatPrice(p.price, settings.currency_symbol);
  const inStockSizes = sizes.filter((s) => variants.some((v) => v.is_active && v.size_id === s.id && (!colourId || v.colour_id === colourId)
    && stock.some((c) => c.variant_id === v.id && c.quantity > 0))).map((s) => s.label);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/staff/products" className="inline-flex items-center gap-1 text-sm text-ink-400 hover:text-ink"><ChevronLeft className="h-4 w-4" /> {t.navProducts}</Link>
        <div className="flex flex-wrap gap-2">
          <ShareButton t={t} variant="full" data={{
            code: p.code, name: p.name_en, url: productUrl(p.code, colourId), imageUrl: shownImages[0] ? imageUrl(shownImages[0].storage_path) : null,
            colour: colour?.name_en, sizes: inStockSizes, price: settings.show_prices ? price : null,
            contact: [settings.contact_phone, settings.telegram_username && `Telegram: ${settings.telegram_username}`].filter(Boolean).join(" · "),
          }} />
          {p.status === "active" && <a href={`/products/${p.code}`} target="_blank"><Button variant="outline" className="h-11"><ExternalLink className="h-4 w-4" /> Public page</Button></a>}
          {can.manageProducts(user.role) && <Link href={`/staff/products/${p.id}/edit`}><Button className="h-11"><Pencil className="h-4 w-4" /> {t.edit}</Button></Link>}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,380px)_1fr]">
        <ProductGallery images={shownImages.map((i) => ({ id: i.id, full: imageUrl(i.storage_path)!, thumb: imageUrl(i.thumb_path)! }))} alt={p.name_en} code={p.code} />
        <div className="space-y-4">
          <div>
            <p className="font-mono text-sm font-semibold">{p.code}</p>
            <h1 className="text-2xl font-semibold">{pick(locale, p.name_en, p.name_km)}</h1>
            {locale === "en" && p.name_km && <p className="text-ink-400">{p.name_km}</p>}
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="text-xl font-semibold">{price}</span>
              {cat && <Badge>{pick(locale, cat.name_en, cat.name_km)}</Badge>}
              <Badge tone={p.status === "active" ? "green" : p.status === "draft" ? "amber" : "neutral"}>{p.status}</Badge>
              {p.is_new_arrival && <Badge tone="gold">{t.navNew}</Badge>}
              {p.is_featured && <Badge tone="blue">{t.featured}</Badge>}
              {p.is_best_seller && <Badge tone="blue">{t.bestSellers}</Badge>}
            </div>
          </div>
          {p.description_en && <p className="whitespace-pre-line text-sm text-ink-600">{pick(locale, p.description_en, p.description_km)}</p>}
          <Card>
            <CardHeader title={t.navStock} description={can.manageStock(user.role) ? undefined : t.readOnly} />
            <div className="p-4">
              <StockMatrix t={t} locale={locale} productId={p.id} productCode={p.code} colours={colours} sizes={sizes} branches={branches}
                variants={variants} stock={stock} editable={can.manageStock(user.role)} userBranchId={user.branch_id} initialColour={colourId} />
            </div>
          </Card>
          <Notice tone="info">{t.stockNotLive}</Notice>
        </div>
      </div>
    </div>
  );
}
