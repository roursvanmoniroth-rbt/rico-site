import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { Card, CardHeader, Notice, PageHeader } from "@/components/ui/card";
import { ProductForm } from "@/components/staff/ProductForm";
import { ImageManager } from "@/components/staff/ImageManager";
import { requireStaff } from "@/lib/auth";
import { getAllCategories, getCategorySizes, getColours, getSizes } from "@/lib/catalog";
import { getStaffProduct } from "@/lib/staff-data";
import type { Product, ProductImage } from "@/lib/types";

// "Write from photo" runs as a server action on this page and can take a while
export const maxDuration = 120;

export default async function EditProduct({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> }) {
  await requireStaff(["admin"]);
  const { id } = await params;
  const sp = await searchParams;
  const [data, categories, colours, sizes, categorySizes] = await Promise.all([getStaffProduct(id), getAllCategories(), getColours(), getSizes(), getCategorySizes()]);
  if (!data) notFound();
  const active = data.variants.filter((v) => v.is_active);
  const colourIds = [...new Set(active.map((v) => v.colour_id))];
  const sizeIds = [...new Set(active.map((v) => v.size_id))];
  const p = data.product as Product;
  return (
    <div className="space-y-6">
      <Link href={`/staff/products/${id}`} className="inline-flex items-center gap-1 text-sm text-ink-400 hover:text-ink"><ChevronLeft className="h-4 w-4" /> {p.code}</Link>
      <PageHeader title={`Edit ${p.code}`} description={`Created ${new Date(p.created_at).toLocaleString("en-GB")} · Last updated ${new Date(p.updated_at).toLocaleString("en-GB")}`} />
      {sp.created && <Notice tone="success">Product created. Now add photos below. You can then use “Write from photo” to draft the details, and enter stock on the product page.</Notice>}
      <Card>
        <CardHeader title="Photos" description="Front, back, side, fabric close-up, details and colour variations." />
        <div className="p-5">
          <ImageManager productId={p.id} productCode={p.code} images={data.images as ProductImage[]} colours={colours.filter((c) => colourIds.includes(c.id))} />
        </div>
      </Card>
      <ProductForm product={p} colourCodes={data.colourCodes} hasPhoto={data.images.length > 0} activeColourIds={colourIds} activeSizeIds={sizeIds} categories={categories} colours={colours} sizes={sizes} categorySizes={categorySizes} />
    </div>
  );
}
