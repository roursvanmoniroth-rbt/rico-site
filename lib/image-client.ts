"use client";
import { getBrowserClient } from "@/lib/supabase/client";
import { IMAGE_BUCKET } from "@/lib/env";

/** Resize in the browser so phones can upload big camera photos quickly. */
async function resize(file: File, maxSide: number, quality: number): Promise<{ blob: Blob; width: number; height: number }> {
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(file, { imageOrientation: "from-image" } as ImageBitmapOptions);
  } catch {
    throw new Error(/\.hei[cf]$/i.test(file.name)
      ? `${file.name}: iPhone HEIC photos can't be read by this browser. On the iPhone go to Settings → Camera → Formats → "Most Compatible", or send the photo to yourself as JPG first.`
      : `${file.name}: this file can't be read as a photo. Please use JPG or PNG.`);
  }
  const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const width = Math.round(bmp.width * scale);
  const height = Math.round(bmp.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(bmp, 0, 0, width, height);
  bmp.close();
  const blob: Blob = await new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("Could not process image"))), "image/jpeg", quality));
  return { blob, width, height };
}

export interface UploadedFile { storage_path: string; thumb_path: string; file_name: string; width: number; height: number; bytes: number }

function storageMessage(msg: string) {
  if (/bucket not found/i.test(msg)) return "Photo storage is not set up: run supabase/migrations/0002_storage.sql in the Supabase SQL Editor.";
  if (/row-level security|unauthorized|403/i.test(msg)) return "Upload refused: only Admin accounts can upload photos. Sign out and in again; if it still fails, run bootstrap_admin for your email.";
  return `Upload failed: ${msg}`;
}

/** Uploads a full-size (≤1600px) JPEG + a 480px thumbnail to Supabase Storage. */
export async function uploadProductImage(file: File, folder: string): Promise<UploadedFile> {
  const [full, thumb] = await Promise.all([resize(file, 1600, 0.86), resize(file, 480, 0.8)]);
  const id = crypto.randomUUID();
  const safeFolder = folder.replace(/[^A-Za-z0-9-_]/g, "_");
  const storage_path = `${safeFolder}/${id}.jpg`;
  const thumb_path = `${safeFolder}/thumb_${id}.jpg`;
  const supabase = getBrowserClient();
  const up = await supabase.storage.from(IMAGE_BUCKET).upload(storage_path, full.blob, { contentType: "image/jpeg", cacheControl: "31536000" });
  if (up.error) throw new Error(storageMessage(up.error.message));
  const upT = await supabase.storage.from(IMAGE_BUCKET).upload(thumb_path, thumb.blob, { contentType: "image/jpeg", cacheControl: "31536000" });
  if (upT.error) {
    await supabase.storage.from(IMAGE_BUCKET).remove([storage_path]);
    throw new Error(storageMessage(upT.error.message));
  }
  return { storage_path, thumb_path, file_name: file.name, width: full.width, height: full.height, bytes: full.blob.size };
}

/** Run async jobs with limited parallelism (keeps phones responsive). */
export async function pool<T, R>(items: T[], limit: number, fn: (item: T, i: number) => Promise<R>, onDone?: (n: number) => void): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  let done = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i], i);
        onDone?.(++done);
      }
    }),
  );
  return out;
}

const TYPES = ["front", "back", "side", "fabric", "detail", "colour"] as const;

/** Guess product code, colour code and image type from a file name such as "PL-001_BLK_back.jpg". */
export function parseImageFileName(name: string, codes: Map<string, string>, colourCodes: Map<string, string>) {
  const base = name.replace(/\.[^.]+$/, "").toUpperCase();
  const tokens = base.split(/[\s_.()]+/).filter(Boolean);
  let productId: string | null = null;
  let matchedCode = "";
  // Longest product code that the file name starts with (handles PL-001 vs PL-0012)
  for (const [code, id] of codes) {
    const after = base.charAt(code.length);
    if (base.startsWith(code) && (after === "" || "_ -(.".includes(after)) && code.length > matchedCode.length) {
      productId = id;
      matchedCode = code;
    }
  }
  const rest = matchedCode ? base.slice(matchedCode.length).split(/[\s_\-.()]+/).filter(Boolean) : tokens;
  const colourId = rest.map((t) => colourCodes.get(t)).find(Boolean) ?? null;
  const lower = rest.map((r) => r.toLowerCase());
  const imageType = (TYPES.find((t) => lower.includes(t)) ?? (lower.includes("close") || lower.includes("closeup") ? "fabric" : "front")) as (typeof TYPES)[number];
  return { productId, code: matchedCode || null, colourId, imageType };
}
