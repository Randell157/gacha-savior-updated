"use client";

import { useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import Genshin from "@/components/Genshin";
import { useAuth } from "@/contexts/AuthContext";
import { SAMPLE_GENSHIN_DATA, SAMPLE_SHOWCASE } from "@/lib/genshin/sampleData";
import { DEFAULT_SHOWCASE_OPTIONS } from "@/lib/genshin/firestoreStore";
import GameIcon from "@/components/GameIcon";
import { GAMES } from "@/lib/games";
import { ClipboardList, Flower2, LayoutGrid, Sparkles, Swords, Users } from "lucide-react";

const FEATURES = [
  {
    icon: Users,
    title: "Characters",
    text: "See every character in the game. The ones you own are in color, and upcoming ones are marked as coming soon. Sort and filter them, star your favorites, and add your own notes and tags. Each character's page has their splash art, level, talents, constellations, weapon and artifacts.",
  },
  {
    icon: Swords,
    title: "Weapons",
    text: "Browse them as cards or a table, with search and filters for type and rarity. Each weapon has a page with every copy you own. It also shows how far your spare copies could refine it.",
  },
  {
    icon: Flower2,
    title: "Artifacts",
    text: "See who's wearing what and which set bonuses are active. Every piece gets a Crit Value score, and filters help you find your best and worst. Cleanup lists the pieces likely safe to feed, with the reason for each.",
  },
  {
    icon: LayoutGrid,
    title: "Team showcase",
    text: "Pin up to five characters to your Genshin overview, and keep up to five named showcases. Each card shows their gear, Crit Value, what's still missing and what changed since your last upload. Save any build as an image.",
  },
  {
    icon: ClipboardList,
    title: "Material planner",
    text: "Pick the levels and talents you're aiming for and see which materials, EXP and Mora you still need. Check one character or weapon, or all your plans added up. You can switch plans off without removing them and see which domains are worth farming today.",
  },
  {
    icon: Sparkles,
    title: "Wish history",
    text: "Import paimon.moe or UIGF files to keep your wishes after the game's six-month limit. See your pity, your 50/50 record, Primogems spent and wishes per month, and download it all as UIGF. A year in review sums up each year as an image you can save.",
  },
];

const PLANNED_GAMES = GAMES.filter((game) => !game.href);

/**
 * The feature cards, shared by the home page and /features: six features in
 * two rows of three, then "More games soon" as a strip (option B from
 * .mockups/feature-cards.html).
 */
export function FeatureGrid() {
  return (
    <div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map(({ icon: Icon, title, text }) => (
          <Card key={title}>
            <CardHeader className="pb-2">
              <Icon className="h-6 w-6 text-gold" aria-hidden />
              <CardTitle className="pt-2 font-display text-base tracking-[0.03em]">{title}</CardTitle>
            </CardHeader>
            <CardContent>
              <CardDescription className="leading-relaxed text-ink-2">{text}</CardDescription>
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
 * real Genshin pages: the user's own when signed in, and the signed-out
 * versions (with the log-in banner) otherwise.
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

export default function Features() {
  const { user } = useAuth();

  return (
    <div className="mx-auto grid w-full max-w-page gap-8 px-4 sm:px-5 lg:px-[30px]">
      <p className="-mt-1 text-[17px] text-ink-2">The main things you can do with your Genshin export.</p>
      <section aria-labelledby="what-you-can-do">
        <h2 id="what-you-can-do" className="section-title mb-4">
          What you can do
        </h2>
        <FeatureGrid />
      </section>
      <section aria-labelledby="sample" className="min-w-0">
        <h2 id="sample" className="section-title">
          Try it with a sample account
        </h2>
        <p className="mb-4 mt-1 text-sm text-ink-2">
          This is the real Genshin overview with a made-up account. Press a character to see their card, or Edit showcase to change the slots.{" "}
          {user ? "The count cards open your own pages." : "Create an account to see your own data."}
        </p>
        <div className="frame p-4 sm:p-6">
          <SampleDashboard />
        </div>
      </section>
    </div>
  );
}
