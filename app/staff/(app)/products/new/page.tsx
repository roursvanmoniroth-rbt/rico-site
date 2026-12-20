import { PageHeader } from "@/components/ui/card";
import { ProductForm } from "@/components/staff/ProductForm";
import { requireStaff } from "@/lib/auth";
import { getAllCategories, getCategorySizes, getColours, getSizes } from "@/lib/catalog";

export default async function NewProduct() {
  await requireStaff(["admin"]);
  const [categories, colours, sizes, categorySizes] = await Promise.all([getAllCategories(), getColours(), getSizes(), getCategorySizes()]);
  return (
    <div>
      <PageHeader title="Add product" description="After saving you can upload photos and enter stock." />
      <ProductForm categories={categories} colours={colours} sizes={sizes} categorySizes={categorySizes} />
    </div>
  );
}
