import type { Locale } from "./dict";

/** Pick the Khmer field when the UI is Khmer and the value exists, else English. */
export function pick(locale: Locale, en: string | null | undefined, km: string | null | undefined) {
  if (locale === "km" && km && km.trim()) return km;
  return en ?? "";
}
