// The build card's saved-picture shapes (Phase 9 step 7, `.mockups/build-card-shapes.html`):
// Full is the long card from before 1.4; the four fixed shapes are made of seven parts placed
// on the card, which Arrange lets the player move and resize. Pure helpers, no `@/` imports,
// so `buildCardLayout.test.ts` can run them under plain Node.

export type BuildShape = "full" | "vertical" | "square" | "tablet" | "horizontal";
export type FixedShape = Exclude<BuildShape, "full">;

export interface BuildShapeInfo {
  shape: BuildShape;
  label: string;
  /** "9:16"; null for Full */
  ratio: string | null;
  /** Size in CSS pixels; the PNG is twice that. Full is 1,200 wide and as tall as it needs. */
  width: number;
  height: number | null;
}

export const BUILD_SHAPES: BuildShapeInfo[] = [
  { shape: "full", label: "Full", ratio: null, width: 1200, height: null },
  { shape: "vertical", label: "Vertical", ratio: "9:16", width: 540, height: 960 },
  { shape: "square", label: "Square", ratio: "1:1", width: 720, height: 720 },
  { shape: "tablet", label: "Tablet", ratio: "4:3", width: 800, height: 600 },
  { shape: "horizontal", label: "Horizontal", ratio: "16:9", width: 960, height: 540 },
];

export const buildShapeInfo = (shape: BuildShape): BuildShapeInfo => BUILD_SHAPES.find((s) => s.shape === shape)!;

export const isBuildShape = (value: unknown): value is BuildShape =>
  typeof value === "string" && BUILD_SHAPES.some((s) => s.shape === value);

/** The shape that suits the screen, as the year in review picks it: Vertical on phones, Tablet on tablets, else Horizontal. */
export function screenBuildShape(width: number): FixedShape {
  return width < 640 ? "vertical" : width < 1024 ? "tablet" : "horizontal";
}

/** Arrange needs room to drag: tablet width and up. */
export const ARRANGE_MIN_WIDTH = 768;

/** "gacha-savior-kaedehara-kazuha-build-16x9.png"; Full has no ratio. */
export function buildFileName(characterName: string, shape: BuildShape): string {
  const slug = characterName
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  const ratio = buildShapeInfo(shape).ratio;
  return `gacha-savior-${slug || "character"}-build${ratio ? `-${ratio.replace(":", "x")}` : ""}.png`;
}

export const PART_KEYS = ["art", "cv", "name", "weapon", "sets", "totals", "pieces"] as const;
export type PartKey = (typeof PART_KEYS)[number];

export const PART_LABELS: Record<PartKey, string> = {
  art: "Splash art",
  cv: "Total CV",
  name: "Name and talents",
  weapon: "Weapon",
  sets: "Set bonuses",
  totals: "From artifacts",
  pieces: "Artifacts",
};

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
export type Layout = Record<PartKey, Rect>;
export type SavedLayouts = Partial<Record<FixedShape, Layout>>;

/** The smallest a part can be made. */
export const MIN_PART = { w: 60, h: 28 };
/** The card's margins: parts snap to them. The bottom one is the footer's top line. */
export const MARGIN = { side: 18, top: 16, bottom: 26 };
/** The footer ("Gacha Savior · Game artwork © HoYoverse") starts this far above the card's bottom. */
export const FOOTER_HEIGHT = 26;
/** Gap kept between parts when snapping beside one another. */
export const SNAP_GAP = 10;
/** How close an edge must come, in card pixels, to snap. */
export const SNAP_DISTANCE = 6;
/** Arrow keys move or resize by this much. */
export const NUDGE = 4;

/**
 * The default layouts: column stacks like the mockup's (`defaultLayout()` in
 * `.mockups/build-card-shapes.html`), resized on 2026-12-03 from a sweep of all 98 characters
 * on the user's account, measuring each part's height at every width:
 * - the Artifacts list is at least 320 px wide (narrower, an elemental DMG goblet runs past its CV),
 *   and 360 px fits every build in 342 px;
 * - the weapon gets as much width as the shape allows, since long passives set the height; only a
 *   few of the longest (Gorou's and Eula's weapons) still need a resize;
 * - the name is 153 px tall from 260 px wide, up to 195 at 200 px;
 * - set bonuses take one line each from about 360 px.
 * Every part ends on or above the footer's top line.
 */
export const DEFAULT_LAYOUTS: Record<FixedShape, Layout> = {
  horizontal: {
    art: { x: 18, y: 16, w: 240, h: 311 },
    name: { x: 18, y: 337, w: 240, h: 177 },
    weapon: { x: 268, y: 16, w: 304, h: 301 },
    totals: { x: 268, y: 327, w: 304, h: 187 },
    cv: { x: 582, y: 16, w: 360, h: 44 },
    pieces: { x: 582, y: 70, w: 360, h: 370 },
    sets: { x: 582, y: 450, w: 360, h: 64 },
  },
  tablet: {
    art: { x: 18, y: 16, w: 200, h: 353 },
    name: { x: 18, y: 379, w: 200, h: 195 },
    cv: { x: 228, y: 16, w: 184, h: 44 },
    weapon: { x: 228, y: 70, w: 184, h: 504 },
    pieces: { x: 422, y: 16, w: 360, h: 344 },
    totals: { x: 422, y: 370, w: 360, h: 156 },
    sets: { x: 422, y: 532, w: 360, h: 42 },
  },
  square: {
    art: { x: 18, y: 16, w: 320, h: 235 },
    name: { x: 18, y: 261, w: 320, h: 153 },
    weapon: { x: 18, y: 424, w: 320, h: 270 },
    cv: { x: 348, y: 16, w: 354, h: 44 },
    sets: { x: 348, y: 70, w: 354, h: 64 },
    totals: { x: 348, y: 144, w: 354, h: 156 },
    pieces: { x: 348, y: 310, w: 354, h: 370 },
  },
  vertical: {
    // 8 px gaps, to give the weapon as much height as the column allows.
    art: { x: 18, y: 16, w: 230, h: 205 },
    cv: { x: 262, y: 16, w: 260, h: 44 },
    name: { x: 262, y: 68, w: 260, h: 153 },
    weapon: { x: 18, y: 229, w: 504, h: 194 },
    sets: { x: 18, y: 431, w: 504, h: 42 },
    totals: { x: 18, y: 481, w: 504, h: 140 },
    pieces: { x: 18, y: 629, w: 504, h: 305 },
  },
};

export function cardSize(shape: FixedShape): { width: number; height: number } {
  const info = buildShapeInfo(shape);
  return { width: info.width, height: info.height! };
}

const copyLayout = (layout: Layout): Layout =>
  Object.fromEntries(PART_KEYS.map((k) => [k, { ...layout[k] }])) as Layout;

/** The shape's saved layout, else a copy of its default. */
export function layoutFor(shape: FixedShape, saved: SavedLayouts): Layout {
  return copyLayout(saved[shape] ?? DEFAULT_LAYOUTS[shape]);
}

/** Keeps a part at least the minimum size and wholly on the card. */
export function clampRect(rect: Rect, shape: FixedShape): Rect {
  const { width, height } = cardSize(shape);
  const w = Math.round(Math.min(width, Math.max(MIN_PART.w, rect.w)));
  const h = Math.round(Math.min(height, Math.max(MIN_PART.h, rect.h)));
  const x = Math.round(Math.min(width - w, Math.max(0, rect.x)));
  const y = Math.round(Math.min(height - h, Math.max(0, rect.y)));
  return { x, y, w, h };
}

const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/**
 * Reads layouts saved in this browser: unknown shapes and parts are dropped, a part with
 * bad numbers gets its default, and every part is put back on the card. A shape whose
 * parts were all bad is dropped, so it shows its default and Reset layout stays off.
 */
export function parseSavedLayouts(raw: unknown): SavedLayouts {
  const out: SavedLayouts = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const shape of ["vertical", "square", "tablet", "horizontal"] as FixedShape[]) {
    const layout = (raw as Record<string, unknown>)[shape];
    if (!layout || typeof layout !== "object" || Array.isArray(layout)) continue;
    let good = 0;
    const parsed = {} as Layout;
    for (const key of PART_KEYS) {
      const r = (layout as Record<string, unknown>)[key] as Partial<Rect> | undefined;
      if (r && typeof r === "object" && finite(r.x) && finite(r.y) && finite(r.w) && finite(r.h)) {
        parsed[key] = clampRect(r as Rect, shape);
        good++;
      } else {
        parsed[key] = { ...DEFAULT_LAYOUTS[shape][key] };
      }
    }
    if (good > 0) out[shape] = parsed;
  }
  return out;
}

/** Where a pointer grabbed a part: an edge or corner to resize, or the middle to move. */
export type Zone = "move" | "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw";

/** Edge zones are this many screen pixels deep. */
export const EDGE_ZONE = 7;

/** Which zone a point (relative to the part's box on screen) is in. */
export function zoneAt(px: number, py: number, boxWidth: number, boxHeight: number, edge = EDGE_ZONE): Zone {
  // A small part on a scaled-down preview keeps a middle to grab: edges are at most a quarter of it.
  const ey = Math.min(edge, boxHeight / 4);
  const ex = Math.min(edge, boxWidth / 4);
  const v = py < ey ? "n" : py > boxHeight - ey ? "s" : "";
  const h = px < ex ? "w" : px > boxWidth - ex ? "e" : "";
  return ((v + h) || "move") as Zone;
}

/** The edges a part can snap to: the card's edges and margins, and every other part's edges and a gap beside them. */
export function snapTargets(layout: Layout, part: PartKey, shape: FixedShape): { xs: number[]; ys: number[] } {
  const { width, height } = cardSize(shape);
  const xs = [0, MARGIN.side, width - MARGIN.side, width];
  const ys = [0, MARGIN.top, height - MARGIN.bottom, height];
  for (const key of PART_KEYS) {
    if (key === part) continue;
    const r = layout[key];
    xs.push(r.x, r.x + r.w, r.x - SNAP_GAP, r.x + r.w + SNAP_GAP);
    ys.push(r.y, r.y + r.h, r.y - SNAP_GAP, r.y + r.h + SNAP_GAP);
  }
  return { xs, ys };
}

/** The closest target within `distance` of `value`, or null. */
export function nearest(value: number, targets: number[], distance = SNAP_DISTANCE): number | null {
  let best: number | null = null;
  for (const t of targets) {
    if (Math.abs(t - value) <= distance && (best === null || Math.abs(t - value) < Math.abs(best - value))) best = t;
  }
  return best;
}

/**
 * A part dragged by (dx, dy) card pixels from where it started (`start`), from `zone`:
 * moved or resized, snapped to nearby edges and kept on the card. Returns the new rect and
 * the guide lines to draw where it snapped.
 */
export function dragRect(
  layout: Layout,
  part: PartKey,
  start: Rect,
  zone: Zone,
  dx: number,
  dy: number,
  shape: FixedShape
): { rect: Rect; guidesX: number[]; guidesY: number[] } {
  const { width, height } = cardSize(shape);
  const { xs, ys } = snapTargets(layout, part, shape);
  const guidesX: number[] = [];
  const guidesY: number[] = [];
  let { x, y, w, h } = start;
  if (zone === "move") {
    x = Math.round(start.x + dx);
    y = Math.round(start.y + dy);
    const left = nearest(x, xs);
    const right = nearest(x + w, xs);
    if (left !== null) {
      x = left;
      guidesX.push(left);
    } else if (right !== null) {
      x = right - w;
      guidesX.push(right);
    }
    const top = nearest(y, ys);
    const bottom = nearest(y + h, ys);
    if (top !== null) {
      y = top;
      guidesY.push(top);
    } else if (bottom !== null) {
      y = bottom - h;
      guidesY.push(bottom);
    }
    x = Math.max(0, Math.min(width - w, x));
    y = Math.max(0, Math.min(height - h, y));
  } else {
    if (zone.includes("e")) {
      let right = Math.min(width, Math.round(start.x + start.w + dx));
      const s = nearest(right, xs);
      if (s !== null) {
        right = s;
        guidesX.push(s);
      }
      w = Math.max(MIN_PART.w, right - x);
    }
    if (zone.includes("s")) {
      let bottom = Math.min(height, Math.round(start.y + start.h + dy));
      const s = nearest(bottom, ys);
      if (s !== null) {
        bottom = s;
        guidesY.push(s);
      }
      h = Math.max(MIN_PART.h, bottom - y);
    }
    if (zone.includes("w")) {
      let left = Math.max(0, Math.round(start.x + dx));
      const s = nearest(left, xs);
      if (s !== null) {
        left = s;
        guidesX.push(s);
      }
      left = Math.min(left, start.x + start.w - MIN_PART.w);
      w = start.x + start.w - left;
      x = left;
    }
    if (zone.includes("n")) {
      let top = Math.max(0, Math.round(start.y + dy));
      const s = nearest(top, ys);
      if (s !== null) {
        top = s;
        guidesY.push(s);
      }
      top = Math.min(top, start.y + start.h - MIN_PART.h);
      h = start.y + start.h - top;
      y = top;
    }
    // A resize that grew past the card's far edge (not possible above, but saved data may be odd).
    w = Math.min(w, width - x);
    h = Math.min(h, height - y);
  }
  return { rect: { x, y, w, h }, guidesX, guidesY };
}

/** Arrow keys: move by (dx, dy) steps, or with Shift grow or shrink the right and bottom edges. */
export function nudgeRect(rect: Rect, dx: number, dy: number, resize: boolean, shape: FixedShape): Rect {
  const { width, height } = cardSize(shape);
  if (resize) {
    return {
      ...rect,
      w: Math.max(MIN_PART.w, Math.min(width - rect.x, rect.w + dx * NUDGE)),
      h: Math.max(MIN_PART.h, Math.min(height - rect.y, rect.h + dy * NUDGE)),
    };
  }
  return {
    ...rect,
    x: Math.max(0, Math.min(width - rect.w, rect.x + dx * NUDGE)),
    y: Math.max(0, Math.min(height - rect.h, rect.y + dy * NUDGE)),
  };
}

/** Pairs of text parts that cover each other (the art may sit behind anything), in PART_KEYS order. */
export function coveringPairs(layout: Layout): [PartKey, PartKey][] {
  const text = PART_KEYS.filter((k) => k !== "art");
  const pairs: [PartKey, PartKey][] = [];
  for (let i = 0; i < text.length; i++) {
    for (let j = i + 1; j < text.length; j++) {
      const a = layout[text[i]];
      const b = layout[text[j]];
      if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) pairs.push([text[i], text[j]]);
    }
  }
  return pairs;
}

/** Text parts that reach into the footer (the art may sit behind it), in PART_KEYS order. */
export function overFooter(layout: Layout, shape: FixedShape): PartKey[] {
  const limit = cardSize(shape).height - FOOTER_HEIGHT;
  return PART_KEYS.filter((k) => k !== "art" && layout[k].y + layout[k].h > limit);
}

/** True when two layouts place every part the same. */
export function sameLayout(a: Layout, b: Layout): boolean {
  return PART_KEYS.every((k) => a[k].x === b[k].x && a[k].y === b[k].y && a[k].w === b[k].w && a[k].h === b[k].h);
}
