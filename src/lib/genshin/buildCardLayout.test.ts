import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_LAYOUTS,
  MIN_PART,
  PART_KEYS,
  buildFileName,
  cardSize,
  clampRect,
  coveringPairs,
  dragRect,
  layoutFor,
  nudgeRect,
  overFooter,
  sameLayout,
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
