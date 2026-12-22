import { Header } from "@/components/public/Header";
import { Footer } from "@/components/public/Footer";
import { getDict } from "@/lib/i18n/server";
import { getPublicSettings } from "@/lib/settings";
import { getShopCategories } from "@/lib/catalog";
import { isSupabaseConfigured } from "@/lib/env";
import { SetupNotice } from "@/components/SetupNotice";

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  if (!isSupabaseConfigured()) return <SetupNotice />;
  const [{ t, locale }, s, categories] = await Promise.all([getDict(), getPublicSettings(), getShopCategories()]);
  return (
    <div className="min-h-screen bg-white">
      <p className="bg-amber-200 px-4 py-2 text-center text-sm text-ink">Preview only. Orders here are not sent. / នេះជាការសាកល្បង ការបញ្ជាទិញនៅទីនេះមិនត្រូវបានផ្ញើទេ។</p>
      <Header t={t} locale={locale} s={s} categories={categories} />
      <main>{children}</main>
      <Footer t={t} locale={locale} s={s} categories={categories} />
    </div>
  );
}
