"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import QuickGuide from "@/components/QuickGuide";
import { Button } from "@/components/ui/button";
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
import { SAMPLE_GENSHIN_DATA, SAMPLE_SHOWCASE } from "@/lib/genshin/sampleData";
import { DEFAULT_SHOWCASE_OPTIONS } from "@/lib/genshin/firestoreStore";
import GameIcon from "@/components/GameIcon";
import { GAMES } from "@/lib/games";
import {
  BookOpen,
  CalendarDays,
  ClipboardList,
  Compass,
  FileSpreadsheet,
  Flag,
  Flower2,
  Gem,
  History,
  LayoutGrid,
  PiggyBank,
  Share2,
  Sparkles,
  Swords,
  Trophy,
  User,
  Users,
} from "lucide-react";
import type { CardIcon } from "@/components/IconCardHeader";

interface FeatureLink {
  icon: CardIcon;
  label: string;
  /** Wishes links name their view (`?view=`), or the page would open on the last one used. */
  href: string;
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
      { icon: Users, label: "Open Characters", href: "/genshin/characters" },
    ],
  },
  {
    icon: Swords,
    title: "Weapons",
    text: "Browse them as cards or a table, with search and filters for type and rarity. Each weapon has a page with every copy you own. It also shows how far your spare copies could refine it.",
    links: [
      { icon: Swords, label: "Open Weapons", href: "/genshin/weapons" },
    ],
  },
  {
    icon: Flower2,
    title: "Artifacts",
    text: "See who's wearing what and which set bonuses are active. Every piece gets a Crit Value score, and filters help you find your best and worst. Cleanup lists the pieces likely safe to feed, with the reason for each. On a character's page, each piece also gets a score for how well it suits them.",
    links: [
      { icon: Flower2, label: "Open Artifacts", href: "/genshin/artifacts" },
    ],
  },
  {
    icon: LayoutGrid,
    title: "Team showcase",
    text: "Pin up to five characters to your Genshin overview, and keep up to five named showcases. Each card shows their gear, Crit Value, what's still missing and what changed since your last upload. Save any build as an image.",
    links: [
      { icon: LayoutGrid, label: "Open Genshin overview", href: "/genshin" },
    ],
  },
  {
    icon: ClipboardList,
    title: "Material planner",
    text: "Pick the levels and talents you're aiming for and see which materials, EXP and Mora you still need. Check one character or weapon, or all your plans added up. You can switch plans off without removing them and see which domains are worth farming today. Crafting hints show what you can make from lower tiers.",
    links: [
      { icon: ClipboardList, label: "Open Planner", href: "/genshin/planner" },
      { icon: Gem, label: "Open Materials", href: "/genshin/materials" },
    ],
  },
  {
    icon: Sparkles,
    title: "Wish history",
    text: "Import paimon.moe or UIGF files to keep your wishes after the game's six-month limit. See your pity, your 50/50 record, Primogems spent and wishes per month, and download it all as UIGF. A year in review sums up each year as an image you can save. Banner history shows what you pulled on each banner, and Pull savings counts the wishes you'll have by a day you choose.",
    links: [
      { icon: Sparkles, label: "Open Wishes", href: "/genshin/wishes?view=history" },
      { icon: Flag, label: "Open Banners", href: "/genshin/wishes?view=banners" },
      { icon: PiggyBank, label: "Open Pull savings", href: "/genshin/wishes?view=savings" },
      { icon: CalendarDays, label: "Open Year in review", href: "/genshin/wishes/year" },
    ],
  },
  {
    icon: Trophy,
    title: "Endgame modes",
    text: "See the enemies, bosses and elements in the current Spiral Abyss, Imaginarium Theater and Stygian Onslaught, and which of your characters meet the level requirement. Press a character in Abyss or Stygian to see KQM guide teams made from characters you own. You can also save your own teams and lineups on the Teams tab, which checks them for repeated characters and missing gear.",
    links: [
      { icon: Trophy, label: "Open Endgame", href: "/genshin/endgame" },
      { icon: Users, label: "Open Teams", href: "/genshin/teams" },
    ],
  },
  {
    icon: History,
    title: "Timeline and collection",
    text: "Watch your account grow with each upload. See when you got your characters and your 4★ and 5★ weapons, if a scan, upload or wish recorded it. Collection progress shows how much of the roster you own, by element and region.",
    links: [
      { icon: History, label: "Open Timeline", href: "/genshin/timeline" },
      { icon: BookOpen, label: "Open Collection", href: "/genshin/characters/collection" },
    ],
  },
  {
    icon: Share2,
    title: "Share, install and download",
    text: "Turn on a public profile to share your showcases with a link. Install the site like an app, and read pages you've already opened with no connection. Download your characters, weapons and artifacts as a spreadsheet.",
    links: [
      { icon: User, label: "Open Profile", href: "/profile" },
      { icon: FileSpreadsheet, label: "Get the spreadsheet", href: "/genshin" },
    ],
  },
];

const PLANNED_GAMES = GAMES.filter((game) => !game.href);

/**
 * The feature cards, shared by the home page and /features: nine features in
 * three rows of three, then "More games soon" as a strip (option B from
 * .mockups/feature-cards.html). `linked` adds each card's links to the
 * player's own pages (option A from .mockups/step13/about-features.html), each
 * with its page's icon (option A from .mockups/ui-polish.html).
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
                  {links.map(({ icon: LinkIcon, label, href }) => (
                    <Link
                      key={label}
                      href={href}
                      className="inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-gold sm:min-h-6"
                    >
                      <LinkIcon className="h-4 w-4 shrink-0" aria-hidden />
                      <span className="underline underline-offset-2">{label}</span>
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
  const [guideOpen, setGuideOpen] = useState(false);
  const guideButton = useRef<HTMLButtonElement>(null);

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
        <Button
          ref={guideButton}
          type="button"
          variant="outline"
          aria-haspopup="dialog"
          onClick={() => setGuideOpen(true)}
          className="mt-3 min-h-11 sm:min-h-10"
        >
          <Compass className="mr-1.5 h-4 w-4" aria-hidden />
          Quick guide
        </Button>
        <QuickGuide
          open={guideOpen}
          onOpenChange={setGuideOpen}
          onCloseFocus={() => guideButton.current?.focus()}
          signedOut={!signedIn}
        />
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
