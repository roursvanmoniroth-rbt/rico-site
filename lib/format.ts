import { IMAGE_BUCKET, SITE_URL, SUPABASE_URL } from "./env";

export function imageUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  return `${SUPABASE_URL}/storage/v1/object/public/${IMAGE_BUCKET}/${path.split("/").map(encodeURIComponent).join("/")}`;
}

export function formatPrice(value: number | null | undefined, symbol = "$"): string | null {
  if (value === null || value === undefined) return null;
  const n = Number(value);
  return `${symbol}${n.toLocaleString("en-US", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
}

export function productUrl(code: string, colourId?: string | null) {
  return `${SITE_URL}/products/${encodeURIComponent(code)}${colourId ? `?colour=${colourId}` : ""}`;
}

export function telegramLink(username: string) {
  const u = username.replace(/^@/, "").replace(/^https?:\/\/t\.me\//, "");
  return u ? `https://t.me/${u}` : null;
}

export function messengerLink(username: string) {
  const u = username.replace(/^https?:\/\/(m\.me|www\.messenger\.com\/t)\//, "");
  return u ? `https://m.me/${u}` : null;
}

export function timeAgo(iso: string) {
  const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export function cn(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}
