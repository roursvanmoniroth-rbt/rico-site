"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { setLocale } from "@/lib/i18n/actions";

export function LanguageSwitcher({ locale, className = "" }: { locale: "en" | "km"; className?: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const change = (l: "en" | "km") =>
    start(async () => {
      await setLocale(l);
      router.refresh();
    });
  return (
    <div className={`inline-flex overflow-hidden rounded-full border border-neutral-300 text-xs ${pending ? "opacity-60" : ""} ${className}`} role="group" aria-label="Language">
      {(["en", "km"] as const).map((l) => (
        <button
          key={l}
          onClick={() => change(l)}
          className={`px-3 py-1 ${locale === l ? "bg-ink text-white" : "bg-white text-ink hover:bg-neutral-50"}`}
          aria-pressed={locale === l}
        >
          {l === "en" ? "EN" : "ខ្មែរ"}
        </button>
      ))}
    </div>
  );
}
