"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { GAMES } from "@/lib/games";
import { useGenshinData } from "@/hooks/useGenshinData";
import PageShell from "@/components/PageShell";
import GameIcon from "@/components/GameIcon";
import { NameLetter, useNoPortrait } from "@/components/NameLetter";
import RequireAuth from "@/components/RequireAuth";
import { GENSHIN_CHARACTERS, getCharacterPortrait, getCharacterRarity } from "@/lib/genshinCharacters";
import { getCharacterDetails } from "@/lib/genshin/characterDetails";
import { cn, formatCharacterDisplayName, formatUploadTime } from "@/lib/utils";

/**
 * The games hub: where a signed-in user lands. Each game with a section gets
 * a card; the rest show as "Coming soon". Genshin Impact is the only game so
 * far, so it's the large featured card.
 */
export default function GamesHubPage() {
  return (
    <RequireAuth skeleton="cards">
      <GamesHub />
    </RequireAuth>
  );
}

const STRIP_SIZE = 24;

function GamesHub() {
  const { username } = useAuth();
  const comingSoon = GAMES.filter((game) => !game.href);

  return (
    <PageShell title="Your games" panel="none">
      <div className="mx-auto grid w-full max-w-page gap-6 px-4 sm:px-5 lg:px-[30px]">
        <p className="-mt-1 text-[17px] text-ink-2">{username ? `Hello, ${username}!` : "Hello!"}</p>
        <GenshinCard />
        {comingSoon.length > 0 && (
          <section aria-labelledby="coming-soon">
            <h2 id="coming-soon" className="section-title mb-3">
              Coming soon
            </h2>
            <ul className="grid gap-4 sm:grid-cols-2">
              {comingSoon.map((game) => (
                <li key={game.id} className="flex items-center gap-4 border border-dashed border-input px-4 py-3">
                  <GameIcon game={game} size={40} className="opacity-75 grayscale" />
                  <div>
                    <p className="font-bold">{game.name}</p>
                    <p className="text-sm text-ink-2">{game.summary}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </PageShell>
  );
}

const GENSHIN = GAMES.find((game) => game.id === "genshin")!;

/** The Genshin card (Codex, `.mockups/pages1.html`): one link, a double gold frame. */
function GenshinCard() {
  const { data, showcase, lastUploadedAt } = useGenshinData();

  // The strip shows the user's own characters, or the roster before an upload.
  const strip = data
    ? data.characters.slice(0, STRIP_SIZE).map((c) => c.key)
    : GENSHIN_CHARACTERS.slice(0, STRIP_SIZE).map((c) => c.key);
  const showcaseKeys = data
    ? showcase.map((key) => (key && data.characters.some((c) => c.key === key) ? key : null))
    : [];

  return (
    <Link href="/genshin" className="frame group grid gap-5 transition-colors hover:bg-accent/40">
      <div className="flex flex-wrap items-center gap-4">
        <GameIcon game={GENSHIN} size={60} />
        <div className="min-w-0">
          <h2 className="font-display text-2xl font-semibold tracking-[0.03em]">Genshin Impact</h2>
          <p className="text-[13px] text-muted-foreground">
            {lastUploadedAt ? `Last uploaded ${formatUploadTime(lastUploadedAt)}` : "No data uploaded yet"}
          </p>
        </div>
        <span className="inline-flex h-10 items-center gap-1.5 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors group-hover:bg-primary/90 max-sm:w-full max-sm:justify-center sm:ml-auto">
          Open Genshin Impact
          <ArrowRight className="h-4 w-4" aria-hidden />
        </span>
      </div>
      <div aria-hidden className="grid grid-cols-6 gap-1.5 sm:grid-cols-8 lg:grid-cols-12">
        {strip.map((key, i) => (
          <Portrait
            key={key}
            characterKey={key}
            className={cn("aspect-square rounded-br-lg", i >= 12 && "hidden sm:block", i >= 16 && "sm:hidden lg:block")}
            sizes="(min-width: 1024px) 80px, 12vw"
          />
        ))}
      </div>
      {data ? (
        <div className="flex flex-wrap items-end gap-x-10 gap-y-5 border-t border-line/50 pt-4">
          <dl className="flex gap-8">
            <Count label="Characters" value={data.characters.length} />
            <Count label="Weapons" value={data.weapons.length} />
            <Count label="Artifacts" value={data.artifacts.length} />
          </dl>
          <div>
            <p className="mb-1.5 text-xs font-semibold text-muted-foreground">Showcase</p>
            <div className="flex gap-1.5">
              {showcaseKeys.map((key, i) =>
                key ? (
                  <Portrait
                    key={i}
                    characterKey={key}
                    title={formatCharacterDisplayName(key)}
                    className="h-11 w-11 rounded-br-lg"
                    sizes="44px"
                  />
                ) : (
                  // Faint and plain: the whole card is one link, so nothing here should look pressable.
                  <div key={i} className="h-11 w-11 rounded-br-lg border border-dashed border-line/60" />
                )
              )}
            </div>
          </div>
        </div>
      ) : (
        <p className="border-t border-line/50 pt-4 text-ink-2">
          Upload your Genshin export to see your characters, weapons and artifacts.
        </p>
      )}
    </Link>
  );
}

function Count({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-col-reverse">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="font-display text-[26px] font-semibold leading-tight text-gold">{value.toLocaleString()}</dd>
    </div>
  );
}

/** A portrait on its element: a glow at night, an edge on parchment. */
function Portrait({
  characterKey,
  className,
  sizes,
  title,
}: {
  characterKey: string;
  className: string;
  sizes: string;
  title?: string;
}) {
  const { noPortrait, onError } = useNoPortrait(characterKey);
  const element = getCharacterDetails(characterKey)?.element?.toLowerCase();
  return (
    <div
      title={title}
      className={cn(
        "el-glow relative overflow-hidden border [container-type:inline-size]",
        element && `el-${element}`,
        getCharacterRarity(characterKey) === 5 ? "border-rarity-5" : "border-line",
        className
      )}
    >
      {noPortrait ? (
        <>
          {/* 45% of the tile, as on the build cards. */}
          <NameLetter characterKey={characterKey} className="text-[45cqw]" />
          {/* The letter isn't read out, so a named portrait keeps its name. */}
          {title && <span className="sr-only">{title}</span>}
        </>
      ) : (
        <Image
          src={getCharacterPortrait(characterKey)}
          alt={title ?? ""}
          fill
          sizes={sizes}
          className="object-cover"
          onError={onError}
        />
      )}
    </div>
  );
}
