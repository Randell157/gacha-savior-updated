"use client";

import { useState, type ReactNode } from "react";
import type { OfflineLock } from "@/hooks/useOfflineLock";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  getCharacterDetails,
  getCharacterReactions,
  getCharacterRoles,
  isElementOnly,
  isTraveler,
  REACTION_ELEMENTS,
  TRAVELER_ELEMENTS,
  type CharacterReaction,
} from "@/lib/genshin/characterDetails";
import { getCharacterRarity } from "@/lib/genshinCharacters";
import { cn, ownEntry } from "@/lib/utils";

/** The Codex element class for each element: set it on a wrapper, then use `.text-el` or `.el-pip` inside. */
export const ELEMENT_CLASS: Record<string, string> = {
  Anemo: "el-anemo",
  Geo: "el-geo",
  Electro: "el-electro",
  Dendro: "el-dendro",
  Hydro: "el-hydro",
  Pyro: "el-pyro",
  Cryo: "el-cryo",
};
/** An element chip: the element's name in its text shade on a square chip (no fill, so the shade stays readable). */
export const ELEMENT_CHIP: Record<string, string> = Object.fromEntries(
  Object.entries(ELEMENT_CLASS).map(([element, cls]) => [element, `${cls} text-el`])
);
const PLAIN_PILL = "text-ink-2";

function Pill({ children, className }: { children: React.ReactNode; className: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-sm border border-line px-2 py-px text-xs font-bold", className)}>
      {children}
    </span>
  );
}

/** A small element diamond, for chips that name an element. */
export function ElementPip({ element }: { element: string }) {
  const elementClass = ownEntry(ELEMENT_CLASS, element);
  if (!elementClass) return null;
  return <span aria-hidden="true" className={cn("ornament el-pip !h-[7px] !w-[7px] !shadow-none", elementClass)} />;
}

/** Stars for a rarity, read out as "5-star". */
export function Stars({ rarity }: { rarity: number }) {
  return (
    <>
      <span aria-hidden="true">{"★".repeat(rarity)}</span>
      <span className="sr-only">{rarity}-star</span>
    </>
  );
}

/**
 * What's true of a character for every player: title, element / weapon type /
 * rarity / region chips, playstyle, reactions, then (unless `lore` is off) the lore and small facts.
 * The Traveler's element chip is a dropdown, since the export doesn't say which element.
 */
export default function CharacterGameInfo({
  characterKey,
  travelerElement,
  onTravelerElement,
  ownedSince,
  lore = true,
  lock,
}: {
  characterKey: string;
  travelerElement: string | null;
  onTravelerElement: (element: string) => void;
  /** The "Owned since" line, shown above the description */
  ownedSince?: ReactNode;
  /** The description and small facts at the end; the character page shows them under "From the game" instead */
  lore?: boolean;
  /** Switches the Traveler's element off while offline, where choosing one saves it */
  lock?: OfflineLock;
}) {
  const details = getCharacterDetails(characterKey);
  const rarity = getCharacterRarity(characterKey);
  const roles = getCharacterRoles(characterKey);
  return (
    <>
      {details?.title && (
        <p className="text-sm font-medium text-muted-foreground">{details.title}</p>
      )}
      <div className="flex flex-wrap items-center gap-1.5">
        {isTraveler(characterKey) && (
          <Select value={travelerElement ?? undefined} onValueChange={onTravelerElement}>
            <SelectTrigger
              aria-label="Your Traveler's element"
              {...lock?.control}
              className={cn(
                "h-auto w-auto gap-1 rounded-sm border-input px-2 py-px text-xs font-bold",
                (travelerElement && ownEntry(ELEMENT_CHIP, travelerElement)) || "text-gold data-[placeholder]:text-gold"
              )}
            >
              <SelectValue placeholder="Choose your element" />
            </SelectTrigger>
            <SelectContent>
              {TRAVELER_ELEMENTS.map((element) => (
                <SelectItem key={element} value={element}>
                  {element}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        {details?.element && (
          <Pill className={ELEMENT_CHIP[details.element] ?? PLAIN_PILL}>
            <ElementPip element={details.element} />
            {details.element}
          </Pill>
        )}
        {details?.weaponType && <Pill className={PLAIN_PILL}>{details.weaponType}</Pill>}
        {rarity && (
          <Pill
            className={rarity === 5 ? "border-rarity-5 text-rarity-5-text" : "border-rarity-4 text-rarity-4-text"}
          >
            <Stars rarity={rarity} />
          </Pill>
        )}
        {details?.region && <Pill className={PLAIN_PILL}>{details.region}</Pill>}
      </div>
      {roles.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-semibold text-muted-foreground">
            Playstyle
          </span>
          {roles.map((role) => (
            <Pill key={role} className="bg-accent text-foreground">
              {role}
            </Pill>
          ))}
        </div>
      )}
      {details?.element && isElementOnly(characterKey) ? (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-semibold text-muted-foreground">
            Reactions
          </span>
          <Pill className={ELEMENT_CHIP[details.element] ?? PLAIN_PILL}>
            <ElementPip element={details.element} />
            {details.element} only
          </Pill>
        </div>
      ) : (
        <ReactionsRow
          key={`${characterKey}-${travelerElement}`}
          reactions={getCharacterReactions(characterKey, travelerElement)}
        />
      )}
      {ownedSince}
      {lore && <CharacterLore characterKey={characterKey} />}
    </>
  );
}

/** The character's description in italics, then small facts: affiliation, version, birthday, constellation. */
export function CharacterLore({ characterKey }: { characterKey: string }) {
  const details = getCharacterDetails(characterKey);
  const facts = characterFacts(characterKey);
  if (!details?.description && facts.length === 0) return null;
  return (
    <div className="max-w-2xl">
      {details?.description && (
        <p className="text-sm italic text-muted-foreground">{details.description}</p>
      )}
      {facts.length > 0 && (
        <p className="mt-1 text-xs text-muted-foreground">{facts.join(" · ")}</p>
      )}
    </div>
  );
}

/** Affiliation, version, birthday and constellation name, where the game data has them. */
export function characterFacts(characterKey: string): string[] {
  const details = getCharacterDetails(characterKey);
  return [
    details?.affiliation,
    details?.version && `Version ${details.version}`,
    details?.birthday && `Born ${details.birthday}`,
    details?.constellation && `Constellation: ${details.constellation}`,
  ].filter((fact): fact is string => !!fact);
}

/** A chip per reaction, with its elements as dots. The main reaction's note shows until another chip is pressed. */
function ReactionsRow({ reactions }: { reactions: CharacterReaction[] }) {
  const [selected, setSelected] = useState(0);
  if (reactions.length === 0) return null;
  const current = reactions[selected];
  const currentElements = REACTION_ELEMENTS[current.reaction] ?? [];
  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-xs font-semibold text-muted-foreground">
          Reactions
        </span>
        {reactions.map(({ reaction }, index) => {
          const elements = REACTION_ELEMENTS[reaction] ?? [];
          return (
            <button
              key={reaction}
              type="button"
              aria-pressed={index === selected}
              onClick={() => setSelected(index)}
              className={cn(
                "press inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 text-xs font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                // Controls, unlike the label chips above: a control border, and ink fill once chosen.
                index === selected
                  ? "border-primary bg-primary text-primary-foreground"
                  : cn("border-input hover:bg-accent", ELEMENT_CHIP[elements[0]] ?? PLAIN_PILL, "hover:text-foreground")
              )}
            >
              {elements.map((element) => (
                <ElementPip key={element} element={element} />
              ))}
              {reaction}
            </button>
          );
        })}
      </div>
      <div aria-live="polite">
        <p key={current.reaction} className="fade-up max-w-2xl text-sm text-muted-foreground">
          <span className="font-semibold text-foreground">
            {current.reaction}
            {currentElements.length > 0 && ` (${currentElements.join(" + ")})`}:
          </span>{" "}
          {current.note}
        </p>
      </div>
    </div>
  );
}
