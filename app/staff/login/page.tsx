import { getDict } from "@/lib/i18n/server";
import { getPublicSettings } from "@/lib/settings";
import { LoginForm } from "./LoginForm";
import { LanguageSwitcher } from "@/components/public/LanguageSwitcher";
import { isSupabaseConfigured } from "@/lib/env";
import { SetupNotice } from "@/components/SetupNotice";

export const metadata = { title: "Staff login" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  if (!isSupabaseConfigured()) return <SetupNotice />;
  const sp = await searchParams;
  const [{ t, locale }, s] = await Promise.all([getDict(), getPublicSettings()]);
  return (
    <div className="flex min-h-screen items-center justify-center bg-ivory px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <p className="font-display text-3xl tracking-[0.18em]">{s.brand_name}</p>
          <span className="mx-auto mt-2 block h-px w-10 bg-gold" />
          <p className="mt-3 text-sm text-ink-400">{t.staffPortal}</p>
        </div>
        <div className="rounded-lg border border-ivory-200 bg-white p-6 shadow-sm">
          <LoginForm t={t} next={sp.next ?? "/staff"} initialError={sp.error === "not_staff" ? t.notStaff : undefined} />
        </div>
        <div className="mt-6 flex justify-center"><LanguageSwitcher locale={locale} /></div>
      </div>
    </div>
  );
}
