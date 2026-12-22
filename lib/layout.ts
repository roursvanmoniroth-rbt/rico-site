/** Page layout chosen by the admin under Staff → Layout. Stored in site_settings as "layout". */

export const HOME_BLOCKS = ["hero", "new", "categories", "featured", "best", "contact"] as const;
export const INFO_BLOCKS = ["description", "fabric", "fit", "care", "visit"] as const;
export const BELOW_BLOCKS = ["pictures", "related"] as const;

export type HomeBlock = (typeof HOME_BLOCKS)[number];
export type InfoBlock = (typeof INFO_BLOCKS)[number];
export type BelowBlock = (typeof BELOW_BLOCKS)[number];
export interface Block<T extends string> { id: T; on: boolean }

export interface Layout {
  home: Block<HomeBlock>[];
  /** Folding sections beside the photo on an item page */
  info: Block<InfoBlock>[];
  /** Full-width sections under the item */
  below: Block<BelowBlock>[];
  phoneColumns: 1 | 2;
  computerColumns: 3 | 4;
  bannerSide: "left" | "right";
  /** Item shown in the banner; empty = the newest item with a photo */
  bannerCode: string;
  /** Uploaded banner picture; wins over bannerCode */
  bannerPath: string;
  titleEn: string;
  titleKm: string;
  textEn: string;
  textKm: string;
}

/** Keeps the saved order, drops anything unknown and adds blocks that did not exist when it was saved. */
function blocks<T extends string>(raw: unknown, known: readonly T[]): Block<T>[] {
  const out: Block<T>[] = [];
  for (const b of Array.isArray(raw) ? raw : []) {
    const id = known.find((k) => k === b?.id);
    if (id && !out.some((o) => o.id === id)) out.push({ id, on: b.on !== false });
  }
  for (const id of known) if (!out.some((o) => o.id === id)) out.push({ id, on: true });
  return out;
}

export function normalizeLayout(raw: unknown): Layout {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const text = (k: string, max: number) => (typeof r[k] === "string" ? (r[k] as string).trim().slice(0, max) : "");
  return {
    home: blocks(r.home, HOME_BLOCKS),
    info: blocks(r.info, INFO_BLOCKS),
    below: blocks(r.below, BELOW_BLOCKS),
    phoneColumns: r.phoneColumns === 1 ? 1 : 2,
    computerColumns: r.computerColumns === 3 ? 3 : 4,
    bannerSide: r.bannerSide === "left" ? "left" : "right",
    bannerCode: text("bannerCode", 60),
    bannerPath: text("bannerPath", 300),
    titleEn: text("titleEn", 120),
    titleKm: text("titleKm", 120),
    textEn: text("textEn", 300),
    textKm: text("textKm", 300),
  };
}
