import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ART_MIN_HEIGHT,
  DEFAULT_LAYOUTS,
  MIN_PART,
  PART_KEYS,
  buildFileName,
  cardSize,
  clampRect,
  coveringPairs,
  dragRect,
  fitLayout,
  layoutFor,
  nudgeRect,
  overFooter,
  sameLayout,
  parseFittedLayouts,
  parseSavedLayouts,
  screenBuildShape,
  zoneAt,
  type FixedShape,
} from "./buildCardLayout.ts";

const FIXED: FixedShape[] = ["vertical", "square", "tablet", "horizontal"];

test("file names: lowercased with dashes, the ratio for the fixed shapes", () => {
  assert.equal(buildFileName("Furina", "full"), "gacha-savior-furina-build.png");
  assert.equal(buildFileName("Kaedehara Kazuha", "horizontal"), "gacha-savior-kaedehara-kazuha-build-16x9.png");
  assert.equal(buildFileName("Kamisato Ayaka", "vertical"), "gacha-savior-kamisato-ayaka-build-9x16.png");
  assert.equal(buildFileName("Hu Tao", "square"), "gacha-savior-hu-tao-build-1x1.png");
  assert.equal(buildFileName("Traveler (Anemo)", "tablet"), "gacha-savior-traveler-anemo-build-4x3.png");
  assert.equal(buildFileName("Lyney's—!", "full"), "gacha-savior-lyney-s-build.png");
});

test("the screen-following shape: Vertical under 640, Tablet under 1,024, else Horizontal", () => {
  assert.equal(screenBuildShape(375), "vertical");
  assert.equal(screenBuildShape(639), "vertical");
  assert.equal(screenBuildShape(640), "tablet");
  assert.equal(screenBuildShape(1023), "tablet");
  assert.equal(screenBuildShape(1024), "horizontal");
  assert.equal(screenBuildShape(1920), "horizontal");
});

test("every default layout has every part on the card, above the footer, with no text parts covering", () => {
  for (const shape of FIXED) {
    const { width, height } = cardSize(shape);
    const layout = DEFAULT_LAYOUTS[shape];
    for (const key of PART_KEYS) {
      const r = layout[key];
      assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.w <= width && r.y + r.h <= height, `${shape} ${key} on the card`);
      if (key !== "art") assert.ok(r.y + r.h <= height - 26, `${shape} ${key} above the footer`);
    }
    assert.deepEqual(coveringPairs(layout), [], shape);
    assert.deepEqual(overFooter(layout, shape), [], shape);
  }
});

test("text parts reaching into the footer are listed; the art may sit behind it", () => {
  const layout = layoutFor("horizontal", {});
  layout.pieces.h = 540 - layout.pieces.y; // to the card's bottom
  layout.art = { x: 0, y: 0, w: 960, h: 540 };
  assert.deepEqual(overFooter(layout, "horizontal"), ["pieces"]);
  layout.pieces.h = 514 - layout.pieces.y; // ending on the footer's top line is fine
  assert.deepEqual(overFooter(layout, "horizontal"), []);
});

test("covering pairs list text parts that overlap, never the art", () => {
  const layout = layoutFor("horizontal", {});
  layout.cv = { ...layout.name, x: layout.name.x + 10 };
  assert.deepEqual(coveringPairs(layout), [["cv", "name"]]);
  // Touching edges don't count.
  const touching = layoutFor("square", {});
  touching.sets.y = touching.cv.y + touching.cv.h;
  assert.deepEqual(coveringPairs(touching), []);
});

test("layoutFor gives a copy, so editing it leaves the default alone", () => {
  const layout = layoutFor("square", {});
  layout.name.x = 999;
  assert.equal(DEFAULT_LAYOUTS.square.name.x, 18);
});

test("clampRect keeps a part on the card and at least the minimum size", () => {
  assert.deepEqual(clampRect({ x: -20, y: 900, w: 10, h: 5 }, "horizontal"), { x: 0, y: 540 - MIN_PART.h, w: MIN_PART.w, h: MIN_PART.h });
  assert.deepEqual(clampRect({ x: 100, y: 0, w: 5000, h: 50.4 }, "square"), { x: 0, y: 0, w: 720, h: 50 });
});

test("reading saved layouts drops bad data, fills bad parts from the default and clamps onto the card", () => {
  assert.deepEqual(parseSavedLayouts(null), {});
  assert.deepEqual(parseSavedLayouts("nope"), {});
  assert.deepEqual(parseSavedLayouts([1, 2]), {});
  assert.deepEqual(parseSavedLayouts({ full: DEFAULT_LAYOUTS.square, round: {} }), {});
  // A shape with no good parts is dropped.
  assert.deepEqual(parseSavedLayouts({ square: { name: { x: "1" } } }), {});

  const saved = parseSavedLayouts({
    square: {
      name: { x: 700, y: 10, w: 290, h: 180 },
      weapon: { x: 1, y: 2, w: Number.NaN, h: 4 },
      ghost: { x: 0, y: 0, w: 100, h: 100 },
    },
  });
  assert.ok(saved.square);
  assert.deepEqual(saved.square.name, { x: 720 - 290, y: 10, w: 290, h: 180 });
  assert.deepEqual(saved.square.weapon, DEFAULT_LAYOUTS.square.weapon);
  assert.deepEqual(saved.square.art, DEFAULT_LAYOUTS.square.art);
  assert.deepEqual(Object.keys(saved.square).sort(), [...PART_KEYS].sort());
});

test("zones: edges and corners resize, the middle moves", () => {
  assert.equal(zoneAt(50, 50, 100, 100), "move");
  assert.equal(zoneAt(2, 50, 100, 100), "w");
  assert.equal(zoneAt(98, 50, 100, 100), "e");
  assert.equal(zoneAt(50, 1, 100, 100), "n");
  assert.equal(zoneAt(99, 99, 100, 100), "se");
  assert.equal(zoneAt(0, 0, 100, 100), "nw");
  // A part 15 px tall on screen still has a middle to move it by.
  assert.equal(zoneAt(50, 7.5, 200, 15), "move");
  assert.equal(zoneAt(50, 2, 200, 15), "n");
});

test("a part's bottom snaps to the footer's top line", () => {
  const layout = layoutFor("vertical", {});
  const start = { ...layout.pieces, y: 500, h: 400 }; // bottom 900, the top clear of other edges
  const moved = dragRect(layout, "pieces", start, "move", 0, 32, "vertical"); // bottom 932, 2 px from 960 - 26
  assert.equal(moved.rect.y + moved.rect.h, 934);
  assert.deepEqual(moved.guidesY, [934]);
});

test("sameLayout compares every part", () => {
  const a = layoutFor("tablet", {});
  assert.ok(sameLayout(a, layoutFor("tablet", {})));
  a.pieces.w += 1;
  assert.ok(!sameLayout(a, layoutFor("tablet", {})));
});

test("moving snaps to the card's margins and other parts' edges, with guides, and stays on the card", () => {
  const layout = layoutFor("horizontal", {});
  const start = { ...layout.cv }; // x 582, y 16, w 360, h 44
  // Its left edge 3 px past the pieces' left edge (582): snaps back onto it.
  const toEdge = dragRect(layout, "cv", start, "move", 3, 0, "horizontal");
  assert.equal(toEdge.rect.x, 582);
  assert.deepEqual(toEdge.guidesX, [582]);
  // The art 3 px from the card's left edge: snaps to it rather than the margin 15 px away.
  const toCard = dragRect(layout, "art", { ...layout.art }, "move", -15, 0, "horizontal");
  assert.equal(toCard.rect.x, 0);
  // Far past the edge: kept on the card.
  const off = dragRect(layout, "cv", start, "move", 500, -500, "horizontal");
  assert.equal(off.rect.x, 960 - 360);
  assert.equal(off.rect.y, 0);
  // Moved down until its bottom is 3 px past the pieces' top (y 70): snaps onto it.
  const nearPieces = dragRect(layout, "cv", start, "move", 0, 13, "horizontal");
  assert.equal(nearPieces.rect.y + nearPieces.rect.h, 70);
  assert.deepEqual(nearPieces.guidesY, [70]);
  // Nothing near: no guides.
  const free = dragRect(layout, "cv", start, "move", -40, 100, "horizontal");
  assert.deepEqual([free.guidesX, free.guidesY], [[], []]);
});

test("resizing from an edge or corner snaps and keeps the minimum size", () => {
  const layout = layoutFor("square", {});
  const start = { ...layout.weapon }; // x 18, y 424, w 320, h 270
  const wider = dragRect(layout, "weapon", start, "e", 8, 0, "square"); // right 346
  assert.equal(wider.rect.x + wider.rect.w, 348); // the right column's left edge
  const tiny = dragRect(layout, "weapon", start, "nw", 1000, 1000, "square");
  assert.deepEqual([tiny.rect.w, tiny.rect.h], [MIN_PART.w, MIN_PART.h]);
  assert.equal(tiny.rect.x + tiny.rect.w, start.x + start.w);
  assert.equal(tiny.rect.y + tiny.rect.h, start.y + start.h);
});

test("arrow keys move by 4 px and Shift resizes, both kept on the card", () => {
  const r = { x: 0, y: 10, w: 100, h: 50 };
  assert.deepEqual(nudgeRect(r, -1, 0, false, "square"), r);
  assert.deepEqual(nudgeRect(r, 1, 1, false, "square"), { x: 4, y: 14, w: 100, h: 50 });
  assert.deepEqual(nudgeRect(r, 1, -1, true, "square"), { x: 0, y: 10, w: 104, h: 46 });
  assert.equal(nudgeRect({ x: 600, y: 0, w: 118, h: 30 }, 1, 0, true, "square").w, 120);
});

// Content heights from the sweep of the user's account (Eula's, Gorou's weapons, Kujou Sara's sets).
const EULA_V = { cv: 44, name: 153, weapon: 206, sets: 42, totals: 124, pieces: 281 };
const SARA_T = { cv: 44, name: 171, weapon: 228, sets: 64, totals: 138, pieces: 330 };
const GOROU_V = { cv: 44, name: 153, weapon: 239, sets: 42, totals: 124, pieces: 281 };
const GOROU_T = { cv: 44, name: 171, weapon: 535, sets: 42, totals: 140, pieces: 330 };

test("fitting grows the cut-off part and takes the room from spare space below it", () => {
  const base = layoutFor("vertical", {});
  const fit = fitLayout(base, EULA_V, ["weapon"], "vertical");
  assert.ok(fit.changed);
  assert.deepEqual(fit.still, []);
  assert.equal(fit.layout.weapon.h, 206);
  assert.equal(fit.layout.weapon.y, base.weapon.y);
  // The parts below move down, keeping their gaps, and the Artifacts give up their spare space.
  assert.equal(fit.layout.sets.y, fit.layout.weapon.y + 206 + 8);
  assert.equal(fit.layout.pieces.y + fit.layout.pieces.h, 934);
  assert.ok(fit.layout.pieces.h >= EULA_V.pieces);
  // The top row and the art are untouched; nothing covers anything or runs over the footer.
  assert.deepEqual([fit.layout.art, fit.layout.name, fit.layout.cv], [base.art, base.name, base.cv]);
  assert.deepEqual(coveringPairs(fit.layout), []);
  assert.deepEqual(overFooter(fit.layout, "vertical"), []);
});

test("fitting takes room from the art when the column has no other spare space", () => {
  const base = layoutFor("square", {});
  const needs = { cv: 44, name: 153, weapon: 293, sets: 42, totals: 140, pieces: 330 };
  const fit = fitLayout(base, needs, ["weapon"], "square");
  assert.deepEqual(fit.still, []);
  assert.equal(fit.layout.weapon.h, 293);
  assert.equal(fit.layout.art.h, base.art.h - (293 - base.weapon.h));
  assert.equal(fit.layout.weapon.y + fit.layout.weapon.h, 694);
  // The other column is left alone.
  for (const k of ["cv", "sets", "totals", "pieces"] as const) assert.deepEqual(fit.layout[k], base[k]);
});

test("fitting shares the room out over several parts in the column", () => {
  const base = layoutFor("tablet", {});
  const fit = fitLayout(base, SARA_T, ["sets"], "tablet");
  assert.deepEqual(fit.still, []);
  assert.equal(fit.layout.sets.h, 64);
  assert.equal(fit.layout.sets.y + 64, 574);
  assert.ok(fit.layout.pieces.h >= SARA_T.pieces && fit.layout.totals.h >= SARA_T.totals);
  assert.deepEqual(coveringPairs(fit.layout), []);
});

test("a fit that can't clear everything grows what it can and says what's still too small", () => {
  const fit = fitLayout(layoutFor("vertical", {}), GOROU_V, ["weapon"], "vertical");
  assert.ok(fit.changed);
  assert.deepEqual(fit.still, ["weapon"]);
  assert.ok(fit.layout.weapon.h > 194 && fit.layout.weapon.h < 239);
  assert.deepEqual(overFooter(fit.layout, "vertical"), []);
});

test("a fit with no spare room anywhere in the column changes nothing", () => {
  const base = layoutFor("tablet", {});
  const fit = fitLayout(base, GOROU_T, ["weapon"], "tablet");
  assert.equal(fit.changed, false);
  assert.deepEqual(fit.still, ["weapon"]);
  assert.ok(sameLayout(fit.layout, base));
});

test("the art is never fitted below its minimum, and a part too wide (not too short) stays listed", () => {
  const base = layoutFor("square", {});
  const fit = fitLayout(base, { ...EULA_V, weapon: 600, pieces: 360 }, ["weapon", "pieces"], "square");
  assert.equal(fit.layout.art.h, ART_MIN_HEIGHT);
  assert.deepEqual(fit.still, ["weapon", "pieces"]);
  assert.deepEqual(overFooter(fit.layout, "square"), []);
});

test("reading fitted layouts back keeps good characters and shapes and drops the rest", () => {
  assert.deepEqual(parseFittedLayouts(null), {});
  assert.deepEqual(parseFittedLayouts([1]), {});
  const fitted = parseFittedLayouts({ Eula: { vertical: DEFAULT_LAYOUTS.vertical, round: {} }, Gorou: "nope", Sara: {} });
  assert.deepEqual(Object.keys(fitted), ["Eula"]);
  assert.deepEqual(fitted.Eula.vertical, DEFAULT_LAYOUTS.vertical);
});

test("two columns too full at once are each fitted from their own column", () => {
  const base = layoutFor("horizontal", {});
  // Name +40 (the art above can give it), Weapon +40 (From artifacts below has 40 spare).
  const needs = { cv: 44, name: 217, weapon: 341, sets: 42, totals: 147, pieces: 330 };
  const fit = fitLayout(base, needs, ["name", "weapon"], "horizontal");
  assert.deepEqual(fit.still, []);
  assert.equal(fit.layout.name.h, 217);
  assert.equal(fit.layout.weapon.h, 341);
  assert.equal(fit.layout.art.h, base.art.h - 40);
  assert.equal(fit.layout.totals.h, 147);
  assert.deepEqual(overFooter(fit.layout, "horizontal"), []);
});

test("a part that can't fit gives back only its own column's room", () => {
  const base = layoutFor("horizontal", {});
  // Name +60 fits by shrinking the art; Weapon +40 can't (From artifacts has no spare).
  const needs = { cv: 44, name: 237, weapon: 341, sets: 42, totals: 187, pieces: 330 };
  const fit = fitLayout(base, needs, ["name", "weapon"], "horizontal");
  assert.deepEqual(fit.still, ["weapon"]);
  assert.equal(fit.layout.name.h, 237);
  assert.equal(fit.layout.art.h, base.art.h - 60);
  assert.equal(fit.layout.weapon.h, base.weapon.h);
});

test("a part under two columns moves up when both give room", () => {
  const base = layoutFor("vertical", {});
  // Weapon +33, nothing below has spare; Name's content is 120 (33 spare) and the art has more.
  const needs = { cv: 44, name: 120, weapon: 227, sets: 42, totals: 140, pieces: 305 };
  const fit = fitLayout(base, needs, ["weapon"], "vertical");
  assert.deepEqual(fit.still, []);
  assert.equal(fit.layout.weapon.h, 227);
  assert.equal(fit.layout.name.h, 120);
  assert.equal(fit.layout.art.h, base.art.h - 33);
  assert.equal(fit.layout.weapon.y, base.weapon.y - 33);
  assert.deepEqual(coveringPairs(fit.layout), []);
});

test("a part under two columns doesn't take the art's room when the other column can't give any", () => {
  const base = layoutFor("vertical", {});
  // Weapon +33; the art has room but Name (beside it, also above the weapon) has none, so nothing changes.
  const needs = { cv: 44, name: 153, weapon: 227, sets: 42, totals: 140, pieces: 305 };
  const fit = fitLayout(base, needs, ["weapon"], "vertical");
  assert.equal(fit.layout.art.h, base.art.h);
  assert.equal(fit.layout.weapon.y, base.weapon.y);
  assert.deepEqual(fit.still, ["weapon"]);
});

test("room two parts share above them is counted once", () => {
  const base = layoutFor("vertical", {});
  base.art = { x: 18, y: 16, w: 504, h: 300 };
  base.name = { x: 18, y: 326, w: 240, h: 100 };
  base.cv = { x: 270, y: 326, w: 252, h: 100 };
  base.weapon = { x: 18, y: 436, w: 504, h: 100 };
  base.sets = { x: 18, y: 546, w: 504, h: 42 };
  base.totals = { x: 18, y: 598, w: 504, h: 140 };
  base.pieces = { x: 18, y: 748, w: 504, h: 186 };
  const needs = { cv: 100, name: 100, weapon: 150, sets: 42, totals: 140, pieces: 186 };
  const fit = fitLayout(base, needs, ["weapon"], "vertical");
  assert.deepEqual(fit.still, []);
  assert.equal(fit.layout.art.h, 250);
  assert.equal(fit.layout.weapon.y, 386);
  assert.deepEqual(coveringPairs(fit.layout), []);
});

test("on an arranged layout, parts that overlap by a few px count as one column, so nothing ends up covered", () => {
  const base = layoutFor("tablet", {});
  base.weapon = { x: 228, y: 70, w: 184, h: 280 };
  base.sets = { x: 408, y: 360, w: 120, h: 42 }; // 4 px under the weapon's right edge
  base.totals = { x: 532, y: 370, w: 250, h: 156 };
  assert.deepEqual(coveringPairs(base), []);
  const fit = fitLayout(base, { ...SARA_T, weapon: 330, sets: 42 }, ["weapon"], "tablet");
  assert.ok(fit.changed);
  assert.deepEqual(coveringPairs(fit.layout), []);
  assert.equal(fit.layout.sets.y, 70 + 330 + 10);
});

test("an arranged layout with the art behind everything and a part already past the footer still fits safely", () => {
  const base = layoutFor("vertical", {});
  base.art = { x: 0, y: 0, w: 540, h: 960 };
  base.pieces = { ...base.pieces, h: 321 }; // ends at 950, past the footer's top line
  const fit = fitLayout(base, EULA_V, ["weapon"], "vertical");
  assert.deepEqual(fit.still, []);
  assert.equal(fit.layout.art.h, 960);
  assert.ok(fit.layout.pieces.y + fit.layout.pieces.h <= 950);
  assert.deepEqual(coveringPairs(fit.layout), []);
});

test("a fit never makes a part shorter than the smallest part allowed", () => {
  const base = layoutFor("vertical", {});
  const fit = fitLayout(base, { ...EULA_V, cv: 10, weapon: 260, sets: 10 }, ["weapon"], "vertical");
  assert.ok(fit.layout.sets.h >= MIN_PART.h && fit.layout.cv.h >= MIN_PART.h);
});

test("fitted layouts read back with no prototype, and keys that aren't character keys are skipped", () => {
  const layout = { vertical: DEFAULT_LAYOUTS.vertical };
  const fits = parseFittedLayouts(JSON.parse(`{"__proto__": ${JSON.stringify(layout)}, "Eula": ${JSON.stringify(layout)}, "a/b": ${JSON.stringify(layout)}}`));
  assert.deepEqual(Object.keys(fits), ["Eula"]);
  assert.equal(Object.getPrototypeOf(fits), null);
});
