"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import Genshin from "@/components/Genshin";
import { useAuth } from "@/contexts/AuthContext";
import { useGenshinData } from "@/hooks/useGenshinData";
import { setRememberedTabState } from "@/hooks/useRememberedState";
import { SAMPLE_GENSHIN_DATA, SAMPLE_SHOWCASE } from "@/lib/genshin/sampleData";
import { DEFAULT_SHOWCASE_OPTIONS } from "@/lib/genshin/firestoreStore";
import GameIcon from "@/components/GameIcon";
import { GAMES } from "@/lib/games";
import { ClipboardList, Flower2, History, LayoutGrid, Share2, Sparkles, Swords, Trophy, Users } from "lucide-react";
import type { CardIcon } from "@/components/IconCardHeader";

interface FeatureLink {
  label: string;
  href: string;
  /** The view the Wishes tab opens on in this tab; a new tab has nothing remembered and goes by `?view=` */
  wishesView?: "history" | "banners" | "savings";
}

interface Feature {
  icon: CardIcon;
  title: string;
  text: string;
  /** The player's own pages, shown when signed in */
  links: FeatureLink[];
}

const FEATURES: Feature[] = [
  {
    icon: Users,
    title: "Characters",
    text: "See every character in the game. The ones you own are in color, and upcoming ones are marked as coming soon. Sort and filter them, star your favorites, and add your own notes and tags. Each character's page has their splash art, level, talents, constellations, weapon and artifacts.",
    links: [
      { label: "Open Characters", href: "/genshin/characters" },
    ],
  },
  {
    icon: Swords,
    title: "Weapons",
    text: "Browse them as cards or a table, with search and filters for type and rarity. Each weapon has a page with every copy you own. It also shows how far your spare copies could refine it.",
    links: [
      { label: "Open Weapons", href: "/genshin/weapons" },
    ],
  },
  {
    icon: Flower2,
    title: "Artifacts",
    text: "See who's wearing what and which set bonuses are active. Every piece gets a Crit Value score, and filters help you find your best and worst. Cleanup lists the pieces likely safe to feed, with the reason for each. On a character's page, each piece also gets a score for how well it suits them.",
    links: [
      { label: "Open Artifacts", href: "/genshin/artifacts" },
    ],
  },
  {
    icon: LayoutGrid,
    title: "Team showcase",
    text: "Pin up to five characters to your Genshin overview, and keep up to five named showcases. Each card shows their gear, Crit Value, what's still missing and what changed since your last upload. Save any build as an image.",
    links: [
      { label: "Open Genshin overview", href: "/genshin" },
    ],
  },
  {
    icon: ClipboardList,
    title: "Material planner",
    text: "Pick the levels and talents you're aiming for and see which materials, EXP and Mora you still need. Check one character or weapon, or all your plans added up. You can switch plans off without removing them and see which domains are worth farming today. Crafting hints show what you can make from lower tiers.",
    links: [
      { label: "Open Planner", href: "/genshin/planner" },
      { label: "Open Materials", href: "/genshin/materials" },
    ],
  },
  {
    icon: Sparkles,
    title: "Wish history",
    text: "Import paimon.moe or UIGF files to keep your wishes after the game's six-month limit. See your pity, your 50/50 record, Primogems spent and wishes per month, and download it all as UIGF. A year in review sums up each year as an image you can save. Banner history shows what you pulled on each banner, and Pull savings counts the wishes you'll have by a day you choose.",
    links: [
      { label: "Open Wishes", href: "/genshin/wishes", wishesView: "history" },
      { label: "Open Banners", href: "/genshin/wishes?view=banners", wishesView: "banners" },
      { label: "Open Pull savings", href: "/genshin/wishes?view=savings", wishesView: "savings" },
      { label: "Open Year in review", href: "/genshin/wishes/year" },
    ],
  },
  {
    icon: Trophy,
    title: "Endgame modes",
    text: "See the enemies and elements in the current Spiral Abyss and Imaginarium Theater, and which of your characters are a high enough level.",
    links: [
      { label: "Open Endgame", href: "/genshin/endgame" },
    ],
  },
  {
    icon: History,
    title: "Timeline and collection",
    text: "Watch your account grow with each upload. See when you got your characters and your 4★ and 5★ weapons, if a scan, upload or wish recorded it. Collection progress shows how much of the roster you own, by element and region.",
    links: [
      { label: "Open Timeline", href: "/genshin/timeline" },
      { label: "Open Collection", href: "/genshin/characters/collection" },
    ],
  },
  {
    icon: Share2,
    title: "Share, install and download",
    text: "Turn on a public profile to share your showcases with a link. Install the site like an app, and read pages you've already opened with no connection. Download your characters, weapons and artifacts as a spreadsheet.",
    links: [
      { label: "Open Profile", href: "/profile" },
      { label: "Get the spreadsheet", href: "/genshin" },
    ],
  },
];

const PLANNED_GAMES = GAMES.filter((game) => !game.href);

/**
 * The feature cards, shared by the home page and /features: nine features in
 * three rows of three, then "More games soon" as a strip (option B from
 * .mockups/feature-cards.html). `linked` adds each card's links to the
 * player's own pages (option A from .mockups/step13/about-features.html).
 */
export function FeatureGrid({ linked = false }: { linked?: boolean }) {
  return (
    <div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map(({ icon: Icon, title, text, links }) => (
          // In two columns the odd last card takes the whole row, so it leaves no hole.
          <Card key={title} className="flex flex-col sm:max-lg:last:odd:col-span-2">
            <CardHeader className="pb-2">
              <Icon className="h-6 w-6 text-gold" aria-hidden />
              <CardTitle className="pt-2 font-display text-base tracking-[0.03em]">{title}</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-1 flex-col">
              <CardDescription className="leading-relaxed text-ink-2">{text}</CardDescription>
              {linked && (
                <div className="mt-auto flex flex-wrap gap-x-[18px] pt-2 sm:gap-y-1.5 sm:pt-3.5">
                  {links.map(({ label, href, wishesView }) => (
                    <Link
                      key={label}
                      href={href}
                      onClick={(event) => {
                        const newTab = event.ctrlKey || event.metaKey || event.shiftKey;
                        if (wishesView && !newTab) setRememberedTabState({ "wishes:view": wishesView });
                      }}
                      className="inline-flex min-h-11 items-center text-sm font-bold text-gold underline underline-offset-2 sm:min-h-6"
                    >
                      {label}
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
      {/* Not a feature yet, so it's a dashed strip like the hub's "Coming soon" list. */}
      <Card className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-dashed border-input bg-transparent px-5 py-3">
        <div className="flex shrink-0 gap-2">
          {PLANNED_GAMES.map((game) => (
            <GameIcon key={game.id} game={game} size={28} className="opacity-75 grayscale" />
          ))}
        </div>
        <div>
          <CardTitle className="text-sm font-bold">More games soon</CardTitle>
          <CardDescription className="mt-0.5 text-ink-2">
            Honkai: Star Rail and Zenless Zone Zero are next.
          </CardDescription>
        </div>
      </Card>
    </div>
  );
}

/**
 * The real Genshin overview with a made-up account. Its count cards open the
 * signed-out Genshin pages, with the log-in banner. Only signed-out visitors
 * see the sample.
 */
export function SampleDashboard() {
  const [showcases, setShowcases] = useState([{ title: "Showcase", picks: SAMPLE_SHOWCASE }]);
  // The settings work in the sample too, but like its showcase they aren't saved.
  const [showcaseOptions, setShowcaseOptions] = useState(DEFAULT_SHOWCASE_OPTIONS);

  return (
    <Genshin
      data={SAMPLE_GENSHIN_DATA}
      showcases={showcases}
      onShowcasesChange={setShowcases}
      showcaseOptions={showcaseOptions}
      onShowcaseOptionsChange={setShowcaseOptions}
      preview
    />
  );
}

/** /features. `signedInHint` stands in for the login until Firebase has read it. */
export default function Features({ signedInHint }: { signedInHint: boolean }) {
  const { user, loading: authLoading } = useAuth();
  const { data, loading, loadError } = useGenshinData();
  const signedIn = !!user || (authLoading && signedInHint);
  const nothingUploaded = !!user && !loading && !data && !loadError;

  return (
    <div className="mx-auto grid w-full max-w-page gap-8 px-4 pt-5 sm:px-5 sm:pt-6 lg:px-[30px]">
      <div className="text-ink-2">
        <p className="text-[17px]">The main things you can do with your Genshin export.</p>
        {nothingUploaded && (
          <p className="mt-2 text-sm">
            Upload your export on the{" "}
            <Link href="/genshin" className="font-bold text-gold underline underline-offset-2">
              Genshin overview
            </Link>{" "}
            to fill these pages.
          </p>
        )}
      </div>
      <section aria-labelledby="what-you-can-do">
        <h2 id="what-you-can-do" className="section-title mb-4">
          What you can do
        </h2>
        <FeatureGrid linked={signedIn} />
      </section>
      {!signedIn && (
        <section aria-labelledby="sample" className="min-w-0">
          <h2 id="sample" className="section-title">
            Try it with a sample account
          </h2>
          <p className="mb-4 mt-1 text-sm text-ink-2">
            This is the real Genshin overview with a made-up account. Press a character to see their card, or Edit showcase to change the slots.
            Create an account to see your own data.
          </p>
          <div className="frame p-4 sm:p-6">
            <SampleDashboard />
          </div>
        </section>
      )}
    </div>
  );
}
