"use client";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { cn, formatCharacterDisplayName } from "@/lib/utils";
import { rarityBackground } from "@/lib/genshinCharacters";
import type { GenshinData } from "@/lib/genshin/types";
import { getWeapon, weaponName } from "@/lib/genshin/weapons";
import { materialName } from "@/lib/genshin/materials";
import { bagId } from "@/lib/genshin/materialBag";
import { useMaterialBag } from "@/hooks/useMaterialBag";
import iconGaps from "@/data/genshin/materialIconGaps.json";
import RarityIcon from "@/components/RarityIcon";
import CharacterAvatar from "@/components/CharacterAvatar";
import WeaponIcon from "@/components/WeaponIcon";
import {
  DEFAULT_SHOWCASE_OPTIONS,
  type NamedShowcase,
  type ShowcaseOptions,
} from "@/lib/genshin/firestoreStore";
import type { BuildSnapshot } from "@/lib/genshin/showcaseBuild";
import Showcase from "@/components/Showcase";
import FarmingToday from "@/components/FarmingToday";

/** Materials `npm run icons:materials` found no icon for; they show the placeholder. */
const NO_ICON = new Set(iconGaps.ids);

/**
 * A material's icon on the overview's Materials tile, as the Materials tab
 * shows it: the icon on its rarity's ground, or the name's first letter for
 * items without one. Until the item list loads it's an empty square, so the
 * placeholder doesn't flash. Decoration: the name beside it is what's read.
 */
function MaterialThumb({ name, icon }: { name: string; icon: { src: string | null; rarity: number } | null }) {
  if (icon?.src) return <RarityIcon src={icon.src} rarity={icon.rarity} size={32} />;
  return (
    <span aria-hidden="true" className={cn("relative block h-8 w-8 shrink-0 rounded-br-[6px]", rarityBackground(icon?.rarity ?? 1))}>
      {icon && (
        <span className="absolute inset-[18%] grid place-items-center border border-dashed border-line font-display text-xs text-muted-foreground">
          {name.charAt(0)}
        </span>
      )}
    </span>
  );
}

interface GenshinProps {
  data: GenshinData;
  /** The player's showcases (titles and slots), saved with the account */
  showcases: NamedShowcase[];
  onShowcasesChange: (showcases: NamedShowcase[]) => void;
  /** The previous upload's builds, for "Since your last upload" */
  previousBuilds?: BuildSnapshot | null;
  /** The showcase's display settings: element colors and CV on each piece */
  showcaseOptions?: ShowcaseOptions;
  onShowcaseOptionsChange: (options: ShowcaseOptions) => void;
  /** The Traveler's element, for their slot's element color */
  travelerElement?: string | null;
  /**
   * For the sample on the home page and /features: showcase portraits aren't
   * links, since the sample characters have no pages behind them, all five slots
   * show so visitors see the idea, and on phones only the first two show until
   * "Show all" is pressed.
   */
  preview?: boolean;
  /** Show the "Genshin Impact" heading; off on /genshin, where it's already the page title */
  heading?: boolean;
}

export default function Genshin({
  data,
  showcases,
  onShowcasesChange,
  previousBuilds = null,
  showcaseOptions = DEFAULT_SHOWCASE_OPTIONS,
  onShowcaseOptionsChange,
  travelerElement = null,
  preview = false,
  heading = true,
}: GenshinProps) {
  const characterCount = data.characters.length;
  const weaponCount = data.weapons.length;
  const artifactCount = data.artifacts.length;
  const summaryCards = [
    { title: "Characters", count: characterCount, href: "/genshin/characters" },
    { title: "Weapons", count: weaponCount, href: "/genshin/weapons" },
    { title: "Artifacts", count: artifactCount, href: "/genshin/artifacts" },
  ];

  const topWeapons = [...data.weapons]
    .sort(
      (a, b) =>
        (getWeapon(b.key)?.rarity ?? 0) - (getWeapon(a.key)?.rarity ?? 0) ||
        b.level - a.level ||
        b.refinement - a.refinement ||
        weaponName(a.key).localeCompare(weaponName(b.key))
    )
    .slice(0, 5);
  const topMaterials = Object.entries(data.materials)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 5);
  // The Materials tab's item list, for each material's icon and rarity (loaded
  // on its own, so the squares are empty for a moment first; if it can't load,
  // every material gets its letter).
  const { bag, failed: bagFailed } = useMaterialBag();
  const materialIcon = (key: string) => {
    if (!bag) return bagFailed ? { src: null, rarity: 1 } : null;
    const id = bagId(key, bag);
    return {
      src: id && !NO_ICON.has(id) ? `/material-icons/${id}.webp` : null,
      rarity: (id && bag[id]?.[1]) || 1,
    };
  };

  return (
    <section>
      {/* Kept for screen readers when hidden, so the card titles (h3) don't skip a level. */}
      <h2 className={heading ? "section-title mb-4" : "sr-only"}>
        Genshin Impact
      </h2>
      <div className="mb-6 grid grid-cols-3 gap-2 sm:gap-4">
        {summaryCards.map(({ title, count, href }) => (
          <Link
            key={title}
            href={href}
            className="group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Card className="h-full p-2.5 transition-colors group-hover:border-gold group-hover:bg-accent sm:p-4">
              <p className="text-xs font-semibold text-muted-foreground sm:text-sm">{title}</p>
              {/* The arrow sits beside the number, since beside the name it ran off the card on phones, and the narrowest phones drop it. */}
              <p className="mt-1 flex items-center justify-between gap-1">
                <span className="font-display text-xl font-semibold tabular-nums text-gold sm:text-[1.625rem]">{count.toLocaleString()}</span>
                <ArrowRight className="hidden h-4 w-4 shrink-0 text-gold transition-transform group-hover:translate-x-0.5 min-[360px]:block" />
              </p>
            </Card>
          </Link>
        ))}
      </div>

      {/* Today's farming list reads the signed-in account, so the sample leaves it out. */}
      {!preview && (
        <div className="mb-6">
          <FarmingToday compact />
        </div>
      )}

      <Showcase
        data={data}
        showcases={showcases}
        onShowcasesChange={onShowcasesChange}
        options={showcaseOptions}
        onOptionsChange={onShowcaseOptionsChange}
        travelerElement={travelerElement}
        previousBuilds={previousBuilds}
        preview={preview}
      />

      <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="section-title text-base">Top weapons</CardTitle>
            <CardDescription>Highest rarity, then level</CardDescription>
          </CardHeader>
          <CardContent>
            {topWeapons.length > 0 ? (
              <>
                <ul className="divide-y divide-line/45">
                  {topWeapons.map((weapon, index) => (
                    <li key={index} className="flex items-center gap-3 py-2">
                      <WeaponIcon weaponKey={weapon.key} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{weaponName(weapon.key)}</p>
                        <p className="text-xs tabular-nums text-muted-foreground">
                          Lv {weapon.level} · R{weapon.refinement}
                        </p>
                      </div>
                      {weapon.location && (
                        <CharacterAvatar
                          characterKey={weapon.location}
                          label={`Equipped by ${formatCharacterDisplayName(weapon.location)}`}
                        />
                      )}
                    </li>
                  ))}
                </ul>
                <Link
                  href="/genshin/weapons"
                  className="group mt-2 inline-flex items-center gap-1 rounded-sm text-sm font-bold text-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  All weapons
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </Link>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                No weapons yet. Upload your export above to see them here.
              </p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="section-title text-base">Materials</CardTitle>
            <CardDescription>What you have the most of</CardDescription>
          </CardHeader>
          <CardContent>
            {topMaterials.length > 0 ? (
              <>
                <ul className="divide-y divide-line/45">
                  {topMaterials.map(([material, count]) => {
                    const name = materialName(material);
                    return (
                      <li key={material} className="flex items-center gap-3 py-2 text-sm">
                        <MaterialThumb name={name} icon={materialIcon(material)} />
                        <span className="min-w-0 flex-1">{name}</span>
                        <span className="font-semibold tabular-nums">{count.toLocaleString()}</span>
                      </li>
                    );
                  })}
                </ul>
                <Link
                  href="/genshin/materials"
                  className="group mt-2 inline-flex items-center gap-1 rounded-sm text-sm font-bold text-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  All materials
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </Link>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                No materials yet. Upload your export above to see them here.
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
