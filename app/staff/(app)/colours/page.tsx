import { PageHeader } from "@/components/ui/card";
import { RowEditor } from "@/components/staff/RowEditor";
import { requireStaff } from "@/lib/auth";
import { getColours } from "@/lib/catalog";

export default async function ColoursPage() {
  await requireStaff(["admin"]);
  const rows = await getColours();
  return (
    <div>
      <PageHeader title="Colours" description="The 2–6 letter code is used in SKUs (PL-001-BLK-M) and photo file names (PL-001_BLK_front.jpg)." />
      <RowEditor table="colours" rows={rows as never} defaults={{ hex: "#cccccc", sort_order: (rows.length + 1) * 10 }}
        columns={[
          { key: "name_en", label: "Name (English)" },
          { key: "name_km", label: "Name (Khmer)", lang: "km" },
          { key: "code", label: "Code", mono: true, placeholder: "BLK", width: "100px" },
          { key: "hex", label: "Swatch", type: "color", width: "170px" },
          { key: "sort_order", label: "Order", type: "number", width: "90px" },
        ]} />
    </div>
  );
}
