import { PageHeader } from "@/components/ui/card";
import { RowEditor } from "@/components/staff/RowEditor";
import { requireStaff } from "@/lib/auth";
import { getAllCategories } from "@/lib/catalog";

export default async function CategoriesPage() {
  await requireStaff(["admin"]);
  const rows = await getAllCategories();
  return (
    <div>
      <PageHeader title="Categories" description="Categories appear in website navigation and filters. Size options per category are set in Product Sizes." />
      <RowEditor table="categories" rows={rows as never} defaults={{ is_active: true, sort_order: (rows.length + 1) * 10 }}
        columns={[
          { key: "name_en", label: "Name (English)", required: true },
          { key: "name_km", label: "Name (Khmer)", lang: "km" },
          { key: "slug", label: "URL slug", mono: true, placeholder: "formal-shirts" },
          { key: "sort_order", label: "Order", type: "number", width: "90px" },
          { key: "is_active", label: "Visible", type: "checkbox", width: "70px" },
        ]} />
    </div>
  );
}
