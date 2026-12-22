"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal, flushSync } from "react-dom";
import { Download, Move } from "lucide-react";
import BuildCardFace, { SAVE_WIDTH, type BuildCardProps } from "@/components/BuildCardFace";
import BuildCardShaped from "@/components/BuildCardShaped";
import Segmented from "@/components/Segmented";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useRememberedState } from "@/hooks/useRememberedState";
import {
  ARRANGE_MIN_WIDTH,
  BUILD_SHAPES,
  PART_KEYS,
  PART_LABELS,
  buildFileName,
  buildShapeInfo,
  coveringPairs,
  dragRect,
  fitLayout,
  isBuildShape,
  layoutFor,
  nudgeRect,
  overFooter,
  parseFittedLayouts,
  parseSavedLayouts,
  sameLayout,
  screenBuildShape,
  zoneAt,
  type BuildShape,
  type FixedShape,
  type Layout,
  type PartKey,
  type PartNeeds,
  type Zone,
} from "@/lib/genshin/buildCardLayout";
import { loadHtmlToImage } from "@/lib/laterParts";
import { cn, formatCharacterDisplayName } from "@/lib/utils";

// Save as image for the build card (Phase 9 step 7, picks 1A and 2B from
// `.mockups/build-card-shapes.html`): a dialog with the shape switch above a scaled
// preview, the size and file name, Arrange for the four fixed shapes, and Save. The
// picture is made from a hidden copy at the shape's real size, as before. Fit for a character
// (step 8, picks A and 1 from `.mockups/build-card-fit.html`): a "Fit for {name}" button at the end
// of the too-small warning restacks the columns for that character only, kept on this device.

const subscribeResize = (onChange: () => void) => {
  window.addEventListener("resize", onChange);
  return () => window.removeEventListener("resize", onChange);
};
const n = (value: number) => value.toLocaleString("en-US");
const CURSOR: Record<Zone, string> = {
  move: "move",
  n: "ns-resize",
  s: "ns-resize",
  e: "ew-resize",
  w: "ew-resize",
  ne: "nesw-resize",
  sw: "nesw-resize",
  nw: "nwse-resize",
  se: "nwse-resize",
};
const HANDLES: { zone: Zone; className: string }[] = [
  { zone: "nw", className: "left-0 top-0 -translate-x-1/2 -translate-y-1/2" },
  { zone: "n", className: "left-1/2 top-0 -translate-x-1/2 -translate-y-1/2" },
  { zone: "ne", className: "right-0 top-0 translate-x-1/2 -translate-y-1/2" },
  { zone: "e", className: "right-0 top-1/2 translate-x-1/2 -translate-y-1/2" },
  { zone: "se", className: "bottom-0 right-0 translate-x-1/2 translate-y-1/2" },
  { zone: "s", className: "bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2" },
  { zone: "sw", className: "bottom-0 left-0 -translate-x-1/2 translate-y-1/2" },
  { zone: "w", className: "left-0 top-1/2 -translate-x-1/2 -translate-y-1/2" },
];

/** The Save as image button and its dialog. */
export default function BuildCardSaveDialog(props: BuildCardProps) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size="sm">
          <Download className="mr-1.5 h-4 w-4" aria-hidden="true" />
          Save as image
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] max-w-[920px] gap-0 overflow-y-auto p-4 sm:p-6">
        <SaveDialogBody {...props} />
      </DialogContent>
    </Dialog>
  );
}

interface Drag {
  part: PartKey;
  zone: Zone;
  startX: number;
  startY: number;
  layout: Layout;
  scale: number;
  pointerId: number;
  /** The latest layout, so a release before the last move has rendered still saves it */
  last: Layout;
}

/** The dialog's inside, mounted only while it's open. */
function SaveDialogBody(props: BuildCardProps) {
  const name = formatCharacterDisplayName(props.character.key);

  // The shape: the last one picked in this tab, else the one that suits the screen.
  const [picked, setPicked] = useRememberedState<BuildShape | null>("buildCard:shape", null);
  const fromScreen = useSyncExternalStore(subscribeResize, () => screenBuildShape(window.innerWidth), () => "horizontal" as const);
  const shape: BuildShape = isBuildShape(picked) ? picked : fromScreen;
  const fixed: FixedShape | null = shape === "full" ? null : shape;
  const info = buildShapeInfo(shape);

  // Layouts for every character, kept per shape in this browser.
  const [savedRaw, setSavedRaw] = useRememberedState<Record<string, unknown>>("buildCard:layouts", {}, "device");
  const saved = parseSavedLayouts(savedRaw);
  // Layouts fitted to one character, kept per character and shape in this browser; they win over the shared one.
  const [fitsRaw, setFitsRaw] = useRememberedState<Record<string, unknown>>("buildCard:fits", {}, "device");
  const fits = parseFittedLayouts(fitsRaw);
  const charKey = props.character.key;
  const fitted = fixed ? fits[charKey]?.[fixed] : undefined;
  const custom = !!fixed && (!!fitted || !!saved[fixed]);

  const roomToArrange = useSyncExternalStore(subscribeResize, () => window.innerWidth >= ARRANGE_MIN_WIDTH, () => true);
  // Saving: Arrange edits wait until the picture is made.
  const [saving, setSaving] = useState(false);
  const [arrangeOn, setArrangeOn] = useState(false);
  const arranging = arrangeOn && roomToArrange && !!fixed;
  const [selected, setSelected] = useState<PartKey | null>(null);
  const [draft, setDraft] = useState<{ shape: FixedShape; layout: Layout } | null>(null);
  const [guides, setGuides] = useState<{ x: number[]; y: number[] }>({ x: [], y: [] });
  const drag = useRef<Drag | null>(null);
  const layout = fixed ? (draft?.shape === fixed ? draft.layout : (fitted ?? layoutFor(fixed, saved))) : null;

  // The preview's room and the Full card's height, measured.
  const [previewBox, setPreviewBox] = useState<HTMLDivElement | null>(null);
  const [room, setRoom] = useState(0);
  useEffect(() => {
    if (!previewBox) return;
    const observer = new ResizeObserver(([entry]) => setRoom(entry.contentRect.width));
    observer.observe(previewBox);
    return () => observer.disconnect();
  }, [previewBox]);
  const [fullCard, setFullCard] = useState<HTMLDivElement | null>(null);
  const [fullHeight, setFullHeight] = useState(0);
  useEffect(() => {
    if (!fullCard) return;
    const observer = new ResizeObserver(() => setFullHeight(fullCard.offsetHeight));
    observer.observe(fullCard);
    return () => observer.disconnect();
  }, [fullCard]);
  const cardWidth = info.width;
  const cardHeight = info.height ?? fullHeight;
  const maxHeight = room > 0 && room < 500 ? 430 : 520;
  const scale = room > 0 ? Math.min(room / cardWidth, cardHeight ? maxHeight / cardHeight : 1, 1) : 0;

  // Parts too small for their text, measured in the preview whenever a part changes size: each text part's
  // content height at its width (which a layout change doesn't alter, so too-short parts are known at once from
  // the layout), and the parts with a line too wide for them (a piece's main stat or a substat over the CV chip).
  const [previewCard, setPreviewCard] = useState<HTMLDivElement | null>(null);
  // Tagged with the shape they were measured in: a new shape's widths aren't measured until after it paints.
  const [measured, setMeasured] = useState<{ shape: FixedShape; heights: PartNeeds } | null>(null);
  const [spill, setSpill] = useState<PartKey[]>([]);
  useEffect(() => {
    if (!previewCard || !fixed) return;
    const check = () => {
      const found: PartKey[] = [];
      const heights: PartNeeds = {};
      for (const part of PART_KEYS) {
        if (part === "art") continue;
        const box = previewCard.querySelector<HTMLElement>(`[data-part="${part}"]`);
        const content = box?.querySelector<HTMLElement>("[data-part-content]");
        if (!box || !content) continue;
        // scrollHeight counts the whole content even in Arrange, where it's capped at the part's height.
        heights[part] = content.scrollHeight;
        // Lines that don't wrap can run over the CV chip inside the part, so each paragraph and list is checked.
        const spills = Array.from(content.querySelectorAll<HTMLElement>("p, ul, dl")).some((el) => el.scrollWidth > el.clientWidth + 1);
        if (content.scrollWidth > content.clientWidth + 1 || spills) found.push(part);
      }
      setSpill((before) => (before.join() === found.join() ? before : found));
      setMeasured((before) =>
        before?.shape === fixed && PART_KEYS.every((k) => before.heights[k] === heights[k]) ? before : { shape: fixed, heights },
      );
    };
    const observer = new ResizeObserver(check);
    previewCard.querySelectorAll("[data-part], [data-part-content]").forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [previewCard, fixed]);
  const needs: PartNeeds = measured && measured.shape === fixed ? measured.heights : {};
  const tightShown =
    fixed && layout
      ? PART_KEYS.filter((k) => k !== "art" && (spill.includes(k) || (needs[k] !== undefined && needs[k]! > layout[k].h + 1)))
      : [];
  const covering = layout ? coveringPairs(layout) : [];
  const footer = layout && fixed ? overFooter(layout, fixed) : [];
  const fixHow = arranging ? "" : roomToArrange ? " with Arrange" : " with Arrange on a tablet or computer";
  const listParts = (parts: PartKey[]) => parts.map((p) => PART_LABELS[p]).join(", ");
  // "Set bonuses", "Artifacts" and "From artifacts" read as plurals.
  const plural = (parts: PartKey[]) => parts.length > 1 || /s$/.test(PART_LABELS[parts[0]]);
  const makeBigger = (parts: PartKey[]) => `Make ${plural(parts) ? "them" : "it"} bigger${fixHow}.`;
  // Fit is offered only when it would change something, not mid-drag, and not over covering or footer warnings,
  // which come from arranging and which a fit doesn't fix.
  const fit = fixed && layout && tightShown.length > 0 && !draft ? fitLayout(layout, needs, tightShown, fixed) : null;
  const canFit = !!fit?.changed && covering.length === 0 && footer.length === 0;
  const warnings = [
    // With Fit on offer the button says how; once fitted, the note says what's still cut off.
    tightShown.length > 0 &&
      !(fitted && !canFit) &&
      `Too small, would be cut off: ${listParts(tightShown)}.${canFit ? "" : ` ${makeBigger(tightShown)}`}`,
    covering.length > 0 && `Covering each other: ${covering.map(([a, b]) => `${PART_LABELS[a]} and ${PART_LABELS[b]}`).join("; ")}.`,
    footer.length > 0 && `Over the footer: ${footer.map((p) => PART_LABELS[p]).join(", ")}. Move ${footer.length > 1 ? "them" : "it"} up${fixHow}.`,
  ].filter(Boolean);
  const coveringParts = new Set([...covering.flat(), ...footer]);

  // Arranging a fitted character changes only their layout.
  const setFitted = (next: Layout | null) => {
    if (!fixed) return;
    const mine = { ...fits[charKey] };
    if (next) mine[fixed] = next;
    else delete mine[fixed];
    const all = { ...fits };
    if (Object.keys(mine).length > 0) all[charKey] = mine;
    else delete all[charKey];
    setFitsRaw(all);
  };
  const commit = (next: Layout) => {
    if (!fixed) return;
    if (fitted) setFitted(next);
    else setSavedRaw({ ...saved, [fixed]: next });
  };
  // Focus follows the buttons that replace each other: Fit → Use the usual layout → Fit, or Save if none is offered.
  const usualRef = useRef<HTMLButtonElement>(null);
  const fitRef = useRef<HTMLButtonElement>(null);
  const saveRef = useRef<HTMLButtonElement>(null);
  const applyFit = () => {
    if (!fit?.changed) return;
    flushSync(() => setFitted(fit.layout));
    usualRef.current?.focus();
  };
  const useUsual = () => {
    flushSync(() => setFitted(null));
    (fitRef.current ?? saveRef.current)?.focus();
  };
  // Reset layout turns itself off, so focus moves on to Done rather than being lost.
  const doneRef = useRef<HTMLButtonElement>(null);
  // Done goes away with the panel, so focus goes back to Arrange.
  const arrangeRef = useRef<HTMLButtonElement>(null);

  const onPointerDown = (part: PartKey) => (event: React.PointerEvent<HTMLDivElement>) => {
    if (!arranging || !layout || saving || event.button !== 0) return;
    event.preventDefault();
    const box = event.currentTarget.getBoundingClientRect();
    const handle = (event.target as HTMLElement).closest<HTMLElement>("[data-handle]")?.dataset.handle as Zone | undefined;
    setSelected(part);
    event.currentTarget.querySelector<HTMLElement>("[data-part-handle]")?.focus({ preventScroll: true });
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      part,
      zone: handle ?? zoneAt(event.clientX - box.left, event.clientY - box.top, box.width, box.height),
      startX: event.clientX,
      startY: event.clientY,
      layout,
      scale,
      pointerId: event.pointerId,
      last: layout,
    };
  };
  const onPointerMove = (part: PartKey) => (event: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.pointerId !== event.pointerId || !fixed || !arranging) {
      if (arranging) {
        const box = event.currentTarget.getBoundingClientRect();
        const handle = (event.target as HTMLElement).closest<HTMLElement>("[data-handle]")?.dataset.handle as Zone | undefined;
        event.currentTarget.style.cursor = CURSOR[handle ?? zoneAt(event.clientX - box.left, event.clientY - box.top, box.width, box.height)];
      }
      return;
    }
    const { rect, guidesX, guidesY } = dragRect(
      d.layout,
      part,
      d.layout[part],
      d.zone,
      (event.clientX - d.startX) / d.scale,
      (event.clientY - d.startY) / d.scale,
      fixed
    );
    d.last = { ...d.layout, [part]: rect };
    setDraft({ shape: fixed, layout: d.last });
    setGuides({ x: guidesX, y: guidesY });
  };
  const endDrag = () => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    // Only a drag that ended while still arranging is kept (the window may have narrowed mid-drag).
    if (arranging && fixed && !sameLayout(d.last, d.layout)) commit(d.last);
    setDraft(null);
    setGuides({ x: [], y: [] });
  };
  const onKeyDown = (part: PartKey) => (event: React.KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (!step || !arranging || !layout || !fixed || saving) return;
    event.preventDefault();
    setSelected(part);
    commit({ ...layout, [part]: nudgeRect(layout[part], step[0], step[1], event.shiftKey, fixed) });
  };
  // Reset layout takes a fitted character back to the shared layout, and the shared layout back to the default.
  const resetLayout = () => {
    if (!fixed) return;
    if (fitted) setFitted(null);
    else {
      const next = { ...saved };
      delete next[fixed];
      setSavedRaw(next);
    }
    doneRef.current?.focus();
  };

  // Saving: a hidden copy at the real size, captured at 2×.
  const [status, setStatus] = useState("");
  const savedRef = useRef<HTMLDivElement>(null);
  const save = async () => {
    setStatus("");
    flushSync(() => setSaving(true));
    try {
      const node = savedRef.current;
      if (!node) throw new Error("The card copy didn't render.");
      // It's off-screen, so lazy images wouldn't load on their own.
      await Promise.all(
        Array.from(node.querySelectorAll("img")).map((img) => {
          img.loading = "eager";
          return img.decode().catch(() => undefined);
        })
      );
      const { toPng } = await loadHtmlToImage();
      const url = await toPng(node, {
        pixelRatio: 2,
        backgroundColor: getComputedStyle(node).backgroundColor,
        // Every Next.js image is /_next/image?url=…, so without the query they'd all share one cached picture.
        includeQueryParams: true,
        // Without the browser's usual Accept header, Next.js sends the transparent WebP icons as JPEGs on black.
        fetchRequestInit: { headers: { Accept: "image/avif,image/webp,image/png,image/*,*/*;q=0.8" } },
      });
      const link = document.createElement("a");
      link.download = buildFileName(name, shape);
      link.href = url;
      link.click();
      setStatus(`Saved ${link.download}.`);
    } catch (error) {
      console.error("Saving the build card failed:", error);
      setStatus("The image couldn't be made. Try again, or take a screenshot instead.");
    } finally {
      setSaving(false);
    }
  };

  const inv = scale > 0 ? 1 / scale : 1;

  return (
    <>
      <DialogTitle className="pr-8">Save as image</DialogTitle>
      <DialogDescription className="mb-3.5 mt-1">
        Pick a shape for where you&apos;ll share it. Every shape shows the whole build.
      </DialogDescription>

      {/* Off while saving, so the picture and its file name keep the shape that was chosen. */}
      <fieldset disabled={saving} className="contents">
        <Segmented
          label="Image shape"
          value={shape}
          onChange={(value) => {
            setPicked(value);
            setSelected(null);
          }}
          className="grid w-full grid-cols-3 gap-y-3 sm:inline-flex sm:w-auto [&>button]:justify-center"
          options={BUILD_SHAPES.map((s) => ({
            value: s.shape,
            label: (
              <>
                {s.label}
                {s.ratio && <span className="hidden text-xs opacity-80 sm:inline"> {s.ratio}</span>}
              </>
            ),
          }))}
        />
      </fieldset>

      <div className="my-2.5 flex flex-wrap items-center justify-between gap-x-3.5 gap-y-1.5">
        <p className="flex flex-wrap gap-x-3.5 gap-y-0.5 text-sm text-muted-foreground">
          <span>
            {info.height
              ? `${n(info.width * 2)} × ${n(info.height * 2)} px`
              : `${n(SAVE_WIDTH * 2)} px wide, as tall as the card`}
          </span>
          <span>
            Saves as <b className="font-bold text-ink-2 [overflow-wrap:anywhere]">{buildFileName(name, shape)}</b>
          </span>
        </p>
        {fixed && roomToArrange && (
          <Button
            ref={arrangeRef}
            type="button"
            variant={arranging ? "default" : "outline"}
            size="sm"
            aria-pressed={arranging}
            disabled={saving}
            onClick={() => {
              setArrangeOn(!arrangeOn);
              setSelected(null);
            }}
          >
            <Move className="mr-1.5 h-4 w-4" aria-hidden="true" />
            Arrange
          </Button>
        )}
      </div>

      {arranging && (
        <div className="mb-2.5 flex flex-wrap items-center gap-x-3.5 gap-y-1.5 border border-line bg-background px-3 py-2 text-sm text-ink-2">
          <p id="arrange-help" className="flex-[1_1_360px]">
            Drag a part to move it. Drag its edges or corners to resize it. Keyboard: Tab to a part, arrow keys move it,
            Shift + arrow keys resize it.
            {fitted
              ? ` This ${info.label} layout is only for ${name}, on this device.`
              : custom && ` Your ${info.label} layout is used for every character.`}
          </p>
          <Button type="button" variant="outline" size="sm" onClick={resetLayout} disabled={!custom || saving}>
            Reset layout
          </Button>
          <Button ref={doneRef} type="button" size="sm" disabled={saving} onClick={() => {
              setArrangeOn(false);
              arrangeRef.current?.focus();
            }}>
            Done
          </Button>
        </div>
      )}
      {fitted && (
        <div className="mb-2 text-sm text-muted-foreground">
          <span aria-hidden="true" className="mb-px mr-2 inline-block h-[7px] w-[7px] rotate-45 bg-gold" />
          <span role="status">
            Fitted for {name} on this device.
            {!draft && tightShown.length > 0 && !canFit && (
              <span className="font-bold text-danger-text">
                {" "}
                {listParts(tightShown)} still {plural(tightShown) ? "don't" : "doesn't"} fit. {makeBigger(tightShown)}
              </span>
            )}
          </span>
          <Button ref={usualRef} type="button" variant="link" disabled={saving} onClick={useUsual} className="ml-2 h-auto p-0 text-sm text-gold">
            Use the usual layout
          </Button>
        </div>
      )}
      {/* Quiet while dragging, so screen readers hear where the part ends up, not every step. */}
      <div className="mb-2 text-sm font-bold text-danger-text [&:has(>p:empty)]:hidden">
        <p role="status" className="inline empty:hidden">
          {draft ? "" : warnings.join(" ")}
        </p>
        {!draft && canFit && (
          <Button
            ref={fitRef}
            type="button"
            variant="outline"
            disabled={saving}
            onClick={applyFit}
            className="ml-2 h-7 border-danger-text bg-transparent px-2.5 align-baseline text-[13px] font-bold text-danger-text hover:bg-danger-text/10 hover:text-danger-text"
          >
            Fit for {name}
          </Button>
        )}
      </div>

      {/* The preview, scaled to fit. */}
      <div
        className="flex justify-center overflow-hidden border border-dashed border-line p-3"
        style={{
          background:
            "repeating-conic-gradient(color-mix(in srgb, hsl(var(--line)) 18%, transparent) 0 25%, transparent 0 50%) 0 0 / 16px 16px",
        }}
      >
        <div ref={setPreviewBox} className="w-full">
          <div
            className="relative mx-auto shadow-md"
            style={{ width: cardWidth * scale, height: cardHeight * scale, ["--inv" as string]: inv.toFixed(3) }}
            {...(arranging
              ? { role: "group", "aria-label": `${info.label} layout`, "aria-describedby": "arrange-help" }
              : { role: "img", "aria-label": `Preview of the ${info.label} picture` })}
          >
            <div className="absolute left-0 top-0 origin-top-left" style={{ transform: `scale(${scale})`, width: cardWidth }}>
              {fixed && layout ? (
                <BuildCardShaped
                  character={props.character}
                  travelerElement={props.travelerElement}
                  shape={fixed}
                  layout={layout}
                  cardRef={setPreviewCard}
                  renderPart={(part, rect, content) => {
                    const isSelected = arranging && selected === part;
                    const isTight = tightShown.includes(part);
                    return (
                      <div
                        data-part={part}
                        className={cn(
                          "absolute",
                          part === "art" ? "z-0" : "z-[1]",
                          arranging
                            ? "group touch-none select-none outline-dashed outline-1 -outline-offset-1 outline-gold/80 has-[:focus-visible]:outline has-[:focus-visible]:outline-foreground has-[:focus-visible]:[outline-width:calc(3px*var(--inv))]"
                            : "overflow-hidden",
                          // The art stays behind when picked, so it never blocks the other parts.
                          isSelected && (part === "art" ? "" : "z-[4]") + " outline outline-gold [outline-width:calc(2px*var(--inv))]",
                          coveringParts.has(part) && "!outline-dashed !outline-destructive ![outline-width:calc(2px*var(--inv))]",
                          isTight && "!outline !outline-destructive ![outline-width:calc(2px*var(--inv))]"
                        )}
                        // The hover cursor is set straight on the element while arranging; "auto" clears it after.
                        style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h, cursor: arranging ? undefined : "auto" }}
                        onPointerDown={onPointerDown(part)}
                        onPointerMove={onPointerMove(part)}
                        onPointerUp={endDrag}
                        onPointerCancel={endDrag}
                        onLostPointerCapture={endDrag}
                      >
                        <div
                          data-part-content=""
                          inert
                          aria-hidden="true"
                          className={cn(part === "art" ? "absolute inset-0" : "w-full", arranging && "pointer-events-none overflow-hidden")}
                          style={arranging && part !== "art" ? { maxHeight: rect.h } : undefined}
                        >
                          {content}
                        </div>
                        {arranging && (
                          // The part's control: an empty box over it, so its name is just the label and position.
                          <div
                            data-part-handle=""
                            tabIndex={0}
                            role="button"
                            aria-roledescription="movable part"
                            aria-label={`${PART_LABELS[part]}, at ${rect.x}, ${rect.y}, ${rect.w} by ${rect.h}`}
                            className="absolute inset-0 focus-visible:outline-none"
                            onKeyDown={onKeyDown(part)}
                            onFocus={() => setSelected(part)}
                          />
                        )}
                        {arranging && (
                          <span
                            aria-hidden="true"
                            className={cn(
                              "pointer-events-none absolute left-0 top-0 z-[5] whitespace-nowrap bg-gold font-bold text-primary-foreground opacity-0 group-hover:opacity-100",
                              isSelected && "opacity-100"
                            )}
                            style={{ fontSize: `calc(11px * var(--inv))`, padding: `0 calc(5px * var(--inv))` }}
                          >
                            {PART_LABELS[part]}
                          </span>
                        )}
                        {isSelected &&
                          HANDLES.map((h) => (
                            <i
                              key={h.zone}
                              data-handle={h.zone}
                              aria-hidden="true"
                              className={cn("absolute z-[6] border-gold bg-card", h.className)}
                              style={{
                                width: "calc(10px * var(--inv))",
                                height: "calc(10px * var(--inv))",
                                borderWidth: "calc(2px * var(--inv))",
                                cursor: CURSOR[h.zone],
                              }}
                            />
                          ))}
                      </div>
                    );
                  }}
                >
                  {guides.x.map((x) => (
                    <i key={`x${x}`} aria-hidden="true" className="pointer-events-none absolute top-0 z-[9] h-full w-px bg-destructive" style={{ left: x }} />
                  ))}
                  {guides.y.map((y) => (
                    <i key={`y${y}`} aria-hidden="true" className="pointer-events-none absolute left-0 z-[9] h-px w-full bg-destructive" style={{ top: y }} />
                  ))}
                </BuildCardShaped>
              ) : (
                <div inert aria-hidden="true">
                  <BuildCardFace {...props} wide cardRef={setFullCard} />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="mt-3.5 flex flex-wrap items-center justify-end gap-2.5">
        <p className="mr-auto text-xs text-muted-foreground empty:hidden" role="status">
          {status}
        </p>
        <Button ref={saveRef} type="button" onClick={save} disabled={saving}>
          <Download className="mr-1.5 h-4 w-4" aria-hidden="true" />
          {saving ? "Saving…" : "Save"}
        </Button>
      </div>

      {saving &&
        createPortal(
          <div
            aria-hidden="true"
            inert
            style={{ position: "fixed", top: 0, left: -4 * SAVE_WIDTH, width: cardWidth, pointerEvents: "none" }}
          >
            {fixed && layout ? (
              <BuildCardShaped
                character={props.character}
                travelerElement={props.travelerElement}
                shape={fixed}
                layout={layout}
                cardRef={savedRef}
              />
            ) : (
              <BuildCardFace {...props} wide cardRef={savedRef} />
            )}
          </div>,
          document.body
        )}
    </>
  );
}
