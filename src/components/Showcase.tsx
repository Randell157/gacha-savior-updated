"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Check, ChevronDown, Pencil, Plus, UserPlus } from "lucide-react";
import OfflineNote from "@/components/OfflineNote";
import ShowcasePicker from "@/components/ShowcasePicker";
import ShowcaseSlot from "@/components/ShowcaseSlot";
import { SHOWCASE_TILE_GRID, ShowcaseTabs, ShowcaseTile } from "@/components/ShowcaseStrip";
import ToggleSwitch from "@/components/ToggleSwitch";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { useOfflineLock, type OfflineLock } from "@/hooks/useOfflineLock";
import { OFFLINE_TYPING } from "@/lib/offline";
import { buildEquipmentIndex } from "@/lib/genshin/equipment";
import {
  MAX_SHOWCASES,
  SHOWCASE_SIZE,
  SHOWCASE_TITLE_MAX,
  emptyShowcase,
  type NamedShowcase,
  type ShowcaseOptions,
} from "@/lib/genshin/firestoreStore";
import { fillOrder, fillSlots, moveSlot, swapSlots, totalCritValue, type BuildSnapshot } from "@/lib/genshin/showcaseBuild";
import type { GenshinData } from "@/lib/genshin/types";
import { cn, formatCharacterDisplayName } from "@/lib/utils";

// The card reads the large weapon data, so it loads only once there's something to feature.
const BuildCard = dynamic(() => import("@/components/BuildCard"), {
  ssr: false,
  loading: () => <div className="h-96 animate-pulse bg-muted motion-reduce:animate-none" />,
});

interface ShowcaseProps {
  data: GenshinData;
  showcases: NamedShowcase[];
  onShowcasesChange: (showcases: NamedShowcase[]) => void;
  options: ShowcaseOptions;
  onOptionsChange: (options: ShowcaseOptions) => void;
  travelerElement: string | null;
  previousBuilds: BuildSnapshot | null;
  /** The home page sample: no links, all five slots, and two at first on phones */
  preview: boolean;
  /** The last change couldn't be saved and was put back */
  saveFailed?: boolean;
}

const FILL_LABELS = { cv: "highest Total CV", level: "highest level, then talents" } as const;

/**
 * The Genshin overview's showcases (`.mockups/showcase-ideas.html`): tabs for
 * up to five, each with its own title and five slots; two display switches;
 * Fill empty slots; and slots that move with their arrows, or trade places when one is dragged onto another.
 * On the signed-in overview (`.mockups/public-profile.html`, Phase 11 step 7) the
 * showcase picker sits on top and the selected build card sits under it, hidden
 * while "Edit showcase" is open. The home page and /features sample stays card first with the columns.
 */
export default function Showcase({
  data,
  showcases,
  onShowcasesChange,
  options,
  onOptionsChange,
  travelerElement,
  previousBuilds,
  preview,
  saveFailed = false,
}: ShowcaseProps) {
  const [active, setActive] = useState(0);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [dragOver, setDragOver] = useState<number | null>(null);
  const [status, setStatus] = useState("");
  const [announcement, setAnnouncement] = useState("");
  // The slot whose card shows below (the first one picked until another is pressed), and the edit view.
  const [shown, setShown] = useState<number | null>(null);
  const [arranging, setArranging] = useState(false);
  // On phones, the sample's slots stack, so most wait for a press.
  const [showAllSlots, setShowAllSlots] = useState(false);
  const section = useRef<HTMLDivElement>(null);
  // The sample saves nothing, so it works offline.
  const lock = useOfflineLock(!preview);
  // Buttons come and go as the showcase changes shape, so focus moves after the render.
  const focusNext = useRef<string | null>(null);
  useEffect(() => {
    if (!focusNext.current) return;
    section.current?.querySelector<HTMLElement>(focusNext.current)?.focus();
    focusNext.current = null;
  });

  const index = Math.min(active, showcases.length - 1);
  const current = showcases[index];
  // Slots holding a character that isn't in the latest upload show as empty.
  const picks = current.picks.map((key) => (key && data.characters.some((c) => c.key === key) ? key : null));
  const equipment = buildEquipmentIndex(data);
  const characterKeys = data.characters.map((c) => c.key);
  const filled = picks.flatMap((key, i) => (key ? [i] : []));
  const emptyCount = picks.length - filled.length;
  const firstEmpty = picks.findIndex((key) => !key);
  const nothingPicked = !preview && showcases.length === 1 && filled.length === 0;

  // Each of these checks `lock.offline` as well as its button: a menu, a picker or a drag may already be
  // under way when the connection drops.
  const update = (next: Partial<NamedShowcase>, at = index) =>
    onShowcasesChange(showcases.map((s, i) => (i === at ? { ...s, ...next } : s)));

  const setSlot = (slot: number, key: string | null) => {
    if (lock.offline) return;
    const next = [...picks];
    next[slot] = key;
    const isEmpty = next.every((k) => !k);
    if (showcases.length === 1 && (filled.length === 0) !== isEmpty) {
      focusNext.current = isEmpty ? "[data-showcase-start]" : `[aria-label="Change character for slot ${slot + 1}"]`;
    }
    // The first pick in an empty showcase opens the slot columns, to go on filling it.
    if (filled.length === 0 && !isEmpty) setArranging(true);
    update({ picks: next });
  };

  const moveTo = (from: number, to: number) => {
    if (from === to || lock.offline) return;
    update({ picks: moveSlot(picks, from, to) });
    const name = formatCharacterDisplayName(picks[from]!);
    setStatus(`${name} moved to slot ${to + 1}.`);
  };
  // Dropping one card on another trades their places.
  const swap = (from: number, to: number) => {
    if (from === to || lock.offline) return;
    update({ picks: swapSlots(picks, from, to) });
    const a = formatCharacterDisplayName(picks[from]!);
    const b = formatCharacterDisplayName(picks[to]!);
    setStatus(`${a} and ${b} swapped places.`);
  };
  const moveBy = (slot: number, direction: -1 | 1) => {
    const target = direction < 0 ? filled.filter((i) => i < slot).pop() : filled.find((i) => i > slot);
    if (target === undefined) return;
    const name = formatCharacterDisplayName(picks[slot]!);
    // Stay on the same arrow, or the other one once this end is reached.
    const atEnd = direction < 0 ? target === filled[0] : target === filled[filled.length - 1];
    const side = (direction < 0) !== atEnd ? "left" : "right";
    focusNext.current = `[aria-label="Move ${name} ${side}"]`;
    moveTo(slot, target);
  };

  const fill = (by: "cv" | "level") => {
    if (lock.offline) return;
    const next = fillSlots(picks, fillOrder(data, by));
    const added = next.filter((key, i) => key && !picks[i]).length;
    update({ picks: next });
    setStatus(
      added
        ? `Filled ${added} empty ${added === 1 ? "slot" : "slots"} by ${FILL_LABELS[by]}. Change or clear any of them.`
        : "Every character is already in this showcase."
    );
  };

  const announcePick = (key: string, showcaseTitle: string) => {
    const cv = totalCritValue(equipment.get(key)?.artifacts ?? []);
    setAnnouncement(`Showing ${formatCharacterDisplayName(key)}'s build from ${showcaseTitle}, Total CV ${cv}.`);
  };

  const selectTab = (i: number) => {
    setActive(i);
    setShown(null);
    setEditing(false);
    setConfirmDelete(false);
    setStatus("");
    if (!preview && !arranging) {
      const next = showcases[i];
      const firstKey = next?.picks.find((key) => key && data.characters.some((c) => c.key === key));
      if (next && firstKey) announcePick(firstKey, next.title);
      else setAnnouncement("");
    }
  };
  const addShowcase = () => {
    const title = `Showcase ${showcases.length + 1}`;
    onShowcasesChange([...showcases, { title, picks: emptyShowcase() }]);
    selectTab(showcases.length);
    focusNext.current = `#showcase-tab-${showcases.length}`;
  };
  const startRename = () => {
    setDraft(current.title);
    setConfirmDelete(false);
    setEditing(true);
    focusNext.current = "#showcase-title";
  };
  const saveTitle = () => {
    if (lock.offline) return;
    const title = draft.trim().slice(0, SHOWCASE_TITLE_MAX);
    if (title) update({ title });
    setEditing(false);
    focusNext.current = "[data-rename]";
  };
  const deleteShowcase = () => {
    onShowcasesChange(showcases.filter((_, i) => i !== index));
    selectTab(Math.max(0, index - 1));
    focusNext.current = `#showcase-tab-${Math.max(0, index - 1)}`;
  };

  const switches = (
    <div className="flex flex-wrap gap-x-5" role="group" aria-label="Showcase display">
      <ToggleSwitch lock={lock} checked={options.elementColors} onChange={(elementColors) => onOptionsChange({ ...options, elementColors })}>
        Element colors
      </ToggleSwitch>
      <ToggleSwitch lock={lock} checked={options.pieceCv} onChange={(pieceCv) => onOptionsChange({ ...options, pieceCv })}>
        CV on each piece
      </ToggleSwitch>
    </div>
  );

  const failedNote = saveFailed && (
    <p role="alert" className="mt-2 text-sm text-danger-text">
      Couldn&apos;t save that change, so it was put back. Check your connection and try again.
    </p>
  );

  if (nothingPicked) {
    return (
      <div ref={section}>
        <Card>
          <CardHeader className="flex-row flex-wrap items-center justify-between gap-3 space-y-0">
            <div>
              <CardTitle className="font-display text-lg font-semibold tracking-[0.03em]">{current.title}</CardTitle>
              <CardDescription className="mt-1.5">Pick up to five characters to feature here.</CardDescription>
            </div>
            <div className="flex flex-wrap gap-2">
              <ShowcasePicker
                slot={0}
                value={null}
                characterKeys={characterKeys}
                showcaseKeys={picks}
                onChange={(key) => setSlot(0, key)}
                startLabel="Choose characters"
                lock={lock}
              />
              <FillMenu onFill={fill} lock={lock} />
            </div>
            <div className="basis-full empty:hidden">
              <OfflineNote lock={lock} className="mt-0" />
              {failedNote}
            </div>
          </CardHeader>
          {status && (
            <p className="px-6 pb-4 text-xs text-muted-foreground" role="status">
              {status}
            </p>
          )}
        </Card>
      </div>
    );
  }

  // The sample features slot 1 as before; the overview features the tile that was pressed.
  const featuredSlot = preview ? (picks[0] ? 0 : null) : shown !== null && picks[shown] ? shown : (filled[0] ?? null);
  const featuredKey = featuredSlot !== null ? picks[featuredSlot] : null;
  const featured = featuredKey ? data.characters.find((c) => c.key === featuredKey) : undefined;
  const strip = !preview && !arranging;
  const startArranging = () => {
    setArranging(true);
    setStatus("");
    focusNext.current = "[data-done-arranging]";
  };
  const stopArranging = () => {
    setArranging(false);
    setEditing(false);
    setConfirmDelete(false);
    setStatus("");
    focusNext.current = "[data-start-arranging]";
  };

  const buildCardSection = featured ? (
    preview ? (
      <section className="mb-6" aria-labelledby="featured-heading">
        <h3 id="featured-heading" className="section-title">
          Featured
        </h3>
        <p className="mb-3 text-sm text-muted-foreground">
          Slot 1 of &ldquo;{current.title}&rdquo;. Move someone to slot 1 to feature them.
        </p>
        <BuildCard
          key={featured.key}
          character={{ ...featured, ...equipment.get(featured.key) }}
          label={`Featured · slot ${featuredSlot! + 1} of ${current.title}`}
          travelerElement={travelerElement}
          preview
          headingLevel={4}
        />
      </section>
    ) : !arranging ? (
      <section id="build" aria-label={`${formatCharacterDisplayName(featured.key)}'s build`} className="mt-6 scroll-mt-4">
        <BuildCard
          key={featured.key}
          character={{ ...featured, ...equipment.get(featured.key) }}
          labelLead={formatCharacterDisplayName(featured.key)}
          label={`slot ${featuredSlot! + 1} of ${current.title}`}
          travelerElement={travelerElement}
          headingLevel={3}
          framed
        />
      </section>
    ) : null
  ) : null;

  return (
    <div ref={section}>
      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </p>
      {preview && buildCardSection}
      <Card>
        <ShowcaseTabs
          titles={showcases.map((s) => s.title)}
          active={index}
          onSelect={selectTab}
          extra={
            showcases.length < MAX_SHOWCASES ? (
              <button
                type="button"
                onClick={addShowcase}
                {...lock.link}
                className="-mb-px inline-flex min-h-11 items-center gap-1 border-b-2 border-transparent px-3 py-2 text-sm font-semibold text-gold hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                New showcase
              </button>
            ) : undefined
          }
        />
        <div id="showcase-panel" role="tabpanel" aria-labelledby={`showcase-tab-${index}`}>
          {strip ? (
            <CardHeader className="flex-row flex-wrap items-start justify-between gap-x-6 gap-y-2 space-y-0">
              <div className="min-w-0">
                <CardTitle className="truncate font-display text-lg font-semibold tracking-[0.03em]">{current.title}</CardTitle>
                <CardDescription className="mt-1.5">
                  {featured
                    ? "Press a character to show their card below."
                    : "No characters in this showcase yet. Press Edit showcase to add some."}
                </CardDescription>
              </div>
              <Button type="button" variant="outline" size="sm" data-start-arranging="" onClick={startArranging} {...lock.control}>
                <Pencil className="mr-1.5 h-4 w-4" aria-hidden="true" />
                Edit showcase
              </Button>
            </CardHeader>
          ) : (
          <CardHeader className="flex-row flex-wrap items-start justify-between gap-x-6 gap-y-2 space-y-0">
            <div className="min-w-0">
              {editing ? (
                <form
                  className="flex flex-wrap items-center gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    saveTitle();
                  }}
                >
                  <Input
                    id="showcase-title"
                    value={draft}
                    maxLength={SHOWCASE_TITLE_MAX}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Escape") {
                        setEditing(false);
                        focusNext.current = "[data-rename]";
                      }
                    }}
                    aria-label="Showcase title"
                    className="h-9 w-56 text-base font-semibold"
                  />
                  <Button type="submit" size="sm" {...lock.control}>
                    Save
                  </Button>
                  <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(false)}>
                    Cancel
                  </Button>
                </form>
              ) : (
                <div className="flex items-center gap-1">
                  <CardTitle className="truncate font-display text-lg font-semibold tracking-[0.03em]">{current.title}</CardTitle>
                  <button
                    type="button"
                    data-rename=""
                    onClick={startRename}
                    {...lock.link}
                    className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    aria-label="Rename this showcase"
                    title="Rename"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  {showcases.length > 1 && !confirmDelete && (
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(true)}
                      {...lock.link}
                      className="rounded-md px-1.5 py-1 text-xs text-muted-foreground hover:bg-accent hover:text-danger-text"
                    >
                      Delete
                    </button>
                  )}
                </div>
              )}
              {confirmDelete ? (
                <p className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-ink-2">
                  Delete &ldquo;{current.title}&rdquo; and its picks?
                  <Button type="button" size="sm" variant="destructive" onClick={deleteShowcase} {...lock.control}>
                    Delete
                  </Button>
                  <Button type="button" size="sm" variant="ghost" onClick={() => setConfirmDelete(false)}>
                    Keep it
                  </Button>
                </p>
              ) : (
                <CardDescription className="mt-1.5">Keep up to 5 favorite characters here.</CardDescription>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              {switches}
              {emptyCount > 0 && <FillMenu onFill={fill} lock={lock} />}
              {!preview && (
                <Button type="button" size="sm" data-done-arranging="" onClick={stopArranging}>
                  <Check className="mr-1.5 h-4 w-4" aria-hidden="true" />
                  Done
                </Button>
              )}
            </div>
          </CardHeader>
          )}
          <CardContent>
            {/* One line for the whole section, right under its controls. */}
            {(lock.offline || failedNote) && (
              <div className="-mt-2 mb-3">
                <OfflineNote lock={lock} className="mt-0">
                  {editing ? OFFLINE_TYPING : undefined}
                </OfflineNote>
                {failedNote}
              </div>
            )}
            {status && (
              <p className="-mt-2 mb-3 text-xs text-muted-foreground" role="status">
                {status}
              </p>
            )}
            {strip ? (
              <div className={SHOWCASE_TILE_GRID} role="group" aria-label={`${current.title}: whose card to show`}>
                {filled.map((i) => {
                  const char = data.characters.find((c) => c.key === picks[i]);
                  if (!char) return null;
                  return (
                    <ShowcaseTile
                      key={char.key}
                      character={{ ...char, ...equipment.get(char.key) }}
                      slot={i}
                      pressed={i === featuredSlot}
                      onPress={() => {
                        setShown(i);
                        announcePick(char.key, current.title);
                      }}
                      elementColors={options.elementColors}
                      travelerElement={travelerElement}
                    />
                  );
                })}
                {emptyCount > 0 && (
                  <button
                    type="button"
                    onClick={startArranging}
                    {...lock.control}
                    className="press flex min-h-11 flex-row items-center justify-center gap-2 border border-dashed border-input p-2 text-xs font-semibold text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:flex-col sm:p-2.5 lg:flex-row lg:text-sm"
                  >
                    <UserPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      Add<span className="hidden lg:inline"> a character</span>
                    </span>
                  </button>
                )}
              </div>
            ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
              {Array.from({ length: SHOWCASE_SIZE }, (_, i) => {
                const key = picks[i];
                // The real showcase shows your picks and one place to add another.
                if (!preview && !key && i !== firstEmpty) return null;
                const hidden = preview && !showAllSlots && i >= 2;
                const picker = (
                  <ShowcasePicker
                    slot={i}
                    value={key}
                    characterKeys={characterKeys}
                    showcaseKeys={picks}
                    onChange={(k) => setSlot(i, k)}
                    lock={lock}
                  />
                );
                const char = key ? data.characters.find((c) => c.key === key) : undefined;
                if (char) {
                  return (
                    <ShowcaseSlot
                      key={key}
                      index={i}
                      character={{ ...char, ...equipment.get(char.key) }}
                      options={options}
                      travelerElement={travelerElement}
                      previousBuilds={previousBuilds}
                      preview={preview}
                      hidden={hidden}
                      onClear={() => setSlot(i, null)}
                      lock={lock}
                      move={{
                        canMoveLeft: filled[0] < i,
                        canMoveRight: filled[filled.length - 1] > i,
                        onMove: (direction) => moveBy(i, direction),
                        dragging: dragFrom === i,
                        dropTarget: dragOver === i && dragFrom !== i,
                        dragHandlers: {
                          onDragStart: (e) => {
                            e.dataTransfer.effectAllowed = "move";
                            e.dataTransfer.setData("text/plain", String(i));
                            setDragFrom(i);
                          },
                          onDragEnd: () => {
                            setDragFrom(null);
                            setDragOver(null);
                          },
                          onDragOver: (e) => {
                            if (dragFrom === null) return;
                            e.preventDefault();
                            if (dragOver !== i) setDragOver(i);
                          },
                          onDragLeave: () => setDragOver((over) => (over === i ? null : over)),
                          onDrop: (e) => {
                            e.preventDefault();
                            if (dragFrom !== null) swap(dragFrom, i);
                            setDragFrom(null);
                            setDragOver(null);
                          },
                        },
                      }}
                    >
                      {picker}
                    </ShowcaseSlot>
                  );
                }
                return (
                  <div
                    key={`empty-${i}`}
                    className={cn(
                      "relative flex min-h-[280px] flex-col border border-dashed border-input bg-background p-3",
                      hidden && "hidden sm:flex"
                    )}
                  >
                    <div className="mb-3 flex min-h-6 items-center">
                      <span className="text-xs font-semibold text-gold">
                        Slot {i + 1}
                      </span>
                    </div>
                    <div className="mb-3 flex flex-1 flex-col items-center justify-center py-4 text-center">
                      <div className="mb-2 flex h-20 w-20 items-center justify-center rounded-br-[14px] border border-dashed border-input bg-card text-muted-foreground">
                        <UserPlus className="h-8 w-8" />
                      </div>
                      <p className="text-sm font-medium text-muted-foreground">Empty slot</p>
                      <p className="mt-1 text-xs text-muted-foreground">Choose a character below</p>
                    </div>
                    {picker}
                  </div>
                );
              })}
            </div>
            )}
            {preview && !showAllSlots && (
              <Button type="button" variant="outline" className="mt-3 w-full sm:hidden" onClick={() => setShowAllSlots(true)}>
                Show all {SHOWCASE_SIZE} slots
              </Button>
            )}
          </CardContent>
        </div>
      </Card>
      {!preview && buildCardSection}
    </div>
  );
}

/** "Fill empty slots": by Total CV, or by level and then talents. It only acts when pressed. */
function FillMenu({ onFill, lock }: { onFill: (by: "cv" | "level") => void; lock: OfflineLock }) {
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="outline" size="sm" {...lock.control}>
          Fill empty slots
          <ChevronDown className="ml-1 h-4 w-4" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={() => onFill("cv")}>By highest Total CV</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => onFill("level")}>By highest level, then talents</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
