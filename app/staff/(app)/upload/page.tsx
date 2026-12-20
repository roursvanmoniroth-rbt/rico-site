import Link from "next/link";
import { Card, CardHeader, PageHeader } from "@/components/ui/card";
import { ProductImport } from "@/components/staff/ProductImport";
import { requireStaff } from "@/lib/auth";

export default async function UploadPage() {
  await requireStaff(["admin"]);
  return (
    <div className="space-y-6">
      <PageHeader title="Product Upload" description="Add one product, or upload hundreds at once from CSV / Excel."
        actions={<Link href="/staff/products/new" className="text-sm underline">Add a single product →</Link>} />
      <Card>
        <CardHeader title="Bulk upload (CSV / Excel .xlsx)" />
        <div className="space-y-4 p-5 text-sm">
          <ul className="list-disc space-y-1 pl-5 text-ink-600">
            <li><strong>Required columns:</strong> <code>code</code>, <code>name_en</code>, <code>category</code> (name or slug).</li>
            <li><strong>Optional:</strong> <code>name_km</code>, <code>price</code>, <code>colours</code> and <code>sizes</code> separated by <code>|</code> (e.g. <code>Black|White</code>, <code>S|M|L</code>), <code>status</code> (active/draft/archived), <code>new_arrival</code>, <code>featured</code>, <code>best_seller</code> (yes/no), <code>description_en</code>, <code>description_km</code>.</li>
            <li>Existing codes are <strong>updated</strong>, not duplicated. Every colour × size combination is created automatically.</li>
            <li>Colours and sizes must already exist (Colours / Product Sizes pages). Rows with problems are skipped and listed — the rest still import.</li>
            <li>Save Khmer text as “CSV UTF-8” in Excel, or upload the .xlsx directly.</li>
          </ul>
          <ProductImport />
        </div>
      </Card>
    </div>
  );
}
