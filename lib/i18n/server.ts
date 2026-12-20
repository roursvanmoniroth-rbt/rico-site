import "server-only";
import { cookies } from "next/headers";
import { dictionaries, type Dict, type Locale } from "./dict";

export async function getLocale(): Promise<Locale> {
  const c = (await cookies()).get("lang")?.value;
  return c === "km" ? "km" : "en";
}

export async function getDict(): Promise<{ t: Dict; locale: Locale }> {
  const locale = await getLocale();
  return { t: dictionaries[locale], locale };
}
