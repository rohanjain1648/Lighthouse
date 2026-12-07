/**
 * TargetLayout: where the stars and distractors go on the table and the wall behind it.
 *
 * Units are centimetres in table space: x runs across the table (0 = the person's midline,
 * negative = left), z runs away from the person along the table top (0 = near edge),
 * and wall items use y = height above the table top.
 *
 * Seeded, so the same seed gives the same session (an OT can repeat a layout).
 * Nothing goes in the centre band, so every item is clearly left or right.
 * Pure TypeScript, no Lens Studio imports.
 */

export type ItemKind = "star" | "distractor";
export type Surface = "table" | "wall";

export interface LayoutItem {
  id: string;
  kind: ItemKind;
  surface: Surface;
  /** cm across, negative = left. */
  x: number;
  /** table: cm away from the near edge. wall: cm above the table top. */
  v: number;
  side: "L" | "R";
}

export interface LayoutConfig {
  stars: number;
  distractors: number;
  /** Share of stars on the left, 0..1. */
  leftShare: number;
  /** Share of all items placed on the wall instead of the table, 0..1. */
  wallShare: number;
  tableWidthCm: number;
  tableDepthCm: number;
  /** Items stay this far inside the table edges. */
  marginCm: number;
  /** No item within this many cm of the midline. */
  centreBandCm: number;
  wallMinCm: number;
  wallMaxCm: number;
  minSpacingCm: number;
  seed: number;
}

export const LEVELS: { [name: string]: Partial<LayoutConfig> } = {
  Gentle: { stars: 8, distractors: 8 },
  Standard: { stars: 12, distractors: 24 },
  Busy: { stars: 16, distractors: 40 },
};

export const DEFAULT_LAYOUT: LayoutConfig = {
  stars: 12,
  distractors: 24,
  leftShare: 0.5,
  wallShare: 0.25,
  tableWidthCm: 160,
  tableDepthCm: 90,
  marginCm: 8,
  centreBandCm: 8,
  wallMinCm: 20,
  wallMaxCm: 70,
  minSpacingCm: 12,
  seed: 1,
};

/** Small fast seeded PRNG (mulberry32). Returns a function giving 0..1. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeLayout(partial: Partial<LayoutConfig> = {}): LayoutItem[] {
  const c: LayoutConfig = { ...DEFAULT_LAYOUT, ...partial };
  const rnd = mulberry32(c.seed);
  const items: LayoutItem[] = [];

  const starsL = Math.round(c.stars * c.leftShare);
  const plan: { kind: ItemKind; side: "L" | "R" }[] = [];
  for (let i = 0; i < c.stars; i++) plan.push({ kind: "star", side: i < starsL ? "L" : "R" });
  for (let i = 0; i < c.distractors; i++) plan.push({ kind: "distractor", side: i % 2 === 0 ? "L" : "R" });

  const halfW = c.tableWidthCm / 2 - c.marginCm;
  let starN = 0;
  let disN = 0;

  for (const p of plan) {
    let placed: LayoutItem | null = null;
    for (let attempt = 0; attempt < 400 && !placed; attempt++) {
      const surface: Surface = rnd() < c.wallShare ? "wall" : "table";
      const mag = c.centreBandCm + rnd() * (halfW - c.centreBandCm);
      const x = p.side === "L" ? -mag : mag;
      const v =
        surface === "table"
          ? c.marginCm + rnd() * (c.tableDepthCm - 2 * c.marginCm)
          : c.wallMinCm + rnd() * (c.wallMaxCm - c.wallMinCm);
      const clash = items.some(
        (o) => o.surface === surface && Math.hypot(o.x - x, o.v - v) < c.minSpacingCm,
      );
      if (!clash) {
        const id = p.kind === "star" ? `star${++starN}` : `dis${++disN}`;
        placed = { id, kind: p.kind, surface, x, v, side: p.side };
      }
    }
    if (placed) items.push(placed);
  }
  return items;
}
