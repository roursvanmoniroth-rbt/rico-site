import { Card, CardHeader, PageHeader } from "@/components/ui/card";
import { RowEditor } from "@/components/staff/RowEditor";
import { CategorySizeMatrix } from "@/components/staff/CategorySizeMatrix";
import { requireStaff } from "@/lib/auth";
import { getAllCategories, getCategorySizes, getSizes } from "@/lib/catalog";

export default async function SizesPage() {
  await requireStaff(["admin"]);
  const [sizes, categories, map] = await Promise.all([getSizes(), getAllCategories(), getCategorySizes()]);
  return (
    <div className="space-y-8">
      <PageHeader title="Product Sizes" description="Each category has its own size system (shirts S–3XL, trousers 28–40, shoes 39–45…)." />
      <Card>
        <CardHeader title="Sizes per category" description="Tick the sizes offered in each category. These are preselected when adding a product and shown in filters." />
        <div className="p-4"><CategorySizeMatrix categories={categories} sizes={sizes} map={map} /></div>
      </Card>
      <Card>
        <CardHeader title="All size labels" description="“Order” controls the display order (S before M, 28 before 30)." />
        <div className="p-4">
          <RowEditor table="sizes" rows={sizes as never} defaults={{ sort_order: 1000 }}
            columns={[{ key: "label", label: "Label", placeholder: "e.g. 4XL or 46" }, { key: "sort_order", label: "Order", type: "number", width: "120px" }]} />
        </div>
      </Card>
    </div>
  );
}
