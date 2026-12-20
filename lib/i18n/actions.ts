"use server";
import { cookies } from "next/headers";

export async function setLocale(locale: "en" | "km") {
  (await cookies()).set("lang", locale === "km" ? "km" : "en", { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
}
