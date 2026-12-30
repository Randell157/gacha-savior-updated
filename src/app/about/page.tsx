import Image from "next/image";
import Link from "next/link";
import { Award, CodeXml, Gamepad2, GraduationCap, Sparkles } from "lucide-react";
import PageShell from "@/components/PageShell";
import SocialLinks from "@/components/SocialLinks";
import GameIcon from "@/components/GameIcon";
import IconCardHeader, { type CardIcon } from "@/components/IconCardHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { GAMES } from "@/lib/games";
import { cn } from "@/lib/utils";

const REPO_URL = "https://github.com/Randell157/gacha-savior-updated";

const BUILT_WITH = ["TypeScript", "React", "Next.js", "Tailwind CSS", "Firebase"];
const ALSO_KNOW = ["C++", "Java", "Python"];

const STORY = [
  { title: "CS capstone at CSUF", text: "The first version, with characters, weapons and artifacts." },
  { title: "Rebuilt as a personal project", text: "A new design and wish history." },
  { title: "Version 1.0, November 2026: The Launch Update", text: "Live, with the code public on GitHub." },
  { title: "Version 1.1, November 2026: The Show-Off Update", text: "Team showcases, build cards and the material planner, plus security fixes." },
  { title: "Version 1.2, November 2026: The Daily Farm Update", text: "Today's farming list, artifact cleanup, notes and tags, quick search and the year in review." },
  { title: "Version 1.3, November 2026: The Codex Update", text: "The Codex redesign: a new look across every page, with gold pity bars and a themed year in review." },
  { title: "Version 1.4, December 2026: The Collector's Update", text: "The Materials tab, collection progress, an account timeline with owned dates, build card shapes and a spreadsheet download." },
  { title: "Version 1.5, December 2026: The Banner Update", text: "An artifact score for each character, a banner history with your own pulls, and pull savings that can fill in from an Inventory Kamera scan." },
  { title: "Version 1.6, December 2026: The Endgame Update", text: "Crafting hints in the planner, an Endgame modes tab for Spiral Abyss and Imaginarium Theater, public profiles you can share, and a site you can install and read offline." },
  { title: "Version 1.7, December 2026: The Fresh Coat Update", text: "Clearer wording across the site, a faster planner, showcase editing that's easier on phones, and new Features cards that link to your own pages." },
  { title: "Version 1.8, December 2026: The Onslaught & Guide Update", text: "Stygian Onslaught in Endgame modes, a Quick guide and page guides for key tabs, local specialties grouped by region, small layout fixes, and Privacy and Terms pages." },
  { title: "Version 1.9, December 2026: The Squads Update", text: "A Teams tab for your own teams and endgame lineups, checks for repeated characters and missing gear, and team suggestions from KQM guides for Spiral Abyss and Stygian Onslaught." },
];

const PLANNED_GAMES = GAMES.filter((game) => !game.href);

const README_CREDITS = `${REPO_URL}#credits`;

/** A link in the credits: [text, address]. */
type CreditLink = [string, string];
interface Credit {
  /** Who, as links with words between them, e.g. [["genshin-db", url], " by theBowja"] */
  who: (CreditLink | string)[];
  what: (CreditLink | string)[];
}

/**
 * The credits a player would care about, from the README's Credits (which stays
 * the full list, with libraries, fonts and tools). Option A1 from `.mockups/credits.html`.
 */
const CREDITS: { title: string; items: Credit[] }[] = [
  {
    title: "Game content",
    items: [
      {
        who: [["HoYoverse", "https://www.hoyoverse.com/"]],
        what: ["Genshin Impact, Honkai: Star Rail and Zenless Zone Zero, and every character, name, picture and line of game text on this site."],
      },
      {
        who: [["Genshin Impact Wiki", "https://genshin-impact.fandom.com/"], " on Fandom"],
        what: ["Character portraits, an enemy icon, the facts behind Endgame modes (Spiral Abyss, Imaginarium Theater and Stygian Onslaught), and the banner pages that settled disagreements in the banner list."],
      },
      {
        who: [["HoYoWiki", "https://wiki.hoyolab.com/"], " and ", ["HoYoLAB", "https://www.hoyolab.com/"]],
        what: ["Splash art, the newest portraits, and weapon and artifact icons."],
      },
      {
        who: [["Enka.Network", "https://enka.network/"], " and ", ["Project Amber", "https://gi.yatta.moe/"]],
        what: ["Material, dish and enemy icons, a few portraits, and the icons HoYoLAB doesn't serve."],
      },
    ],
  },
  {
    title: "Data and guides",
    items: [
      {
        who: [["genshin-db", "https://github.com/theBowja/genshin-db"], " by theBowja"],
        what: ["The game data: stats, talents, weapons, artifact sets and material costs."],
      },
      {
        who: [["KQM (KeqingMains)", "https://keqingmains.com/"]],
        what: ["The character quick guides and infographics behind the site's reactions, artifact substat weights, and team suggestions."],
      },
      {
        who: [["paimon.moe", "https://github.com/MadeBaruna/paimon-moe"], " by Made Baruna"],
        what: [
          "The banner list, checked against ",
          ["Game8's banner history", "https://game8.co/games/Genshin-Impact/archives/603811"],
          ", and the wish history spreadsheet the Wishes tab can read.",
        ],
      },
      {
        who: [["GGanalysis", "https://github.com/OneBST/GGanalysis"], " by OneBST"],
        what: ["The 5★ odds behind the year in review's luck line."],
      },
      {
        who: [["Snap.Hutao", "https://github.com/wangdage12/Snap.Hutao"], " by DGP Studio"],
        what: ["The EXP each level takes, for the planner."],
      },
    ],
  },
  {
    title: "Scanners and file formats",
    items: [
      {
        who: [["Inventory Kamera", "https://github.com/Randell157/Inventory_Kamera_Fork"]],
        what: [
          "The scanner the site points to. I made this updated version, which keeps it working with the current game. It's built on ",
          ["taiwenlee's fork", "https://github.com/taiwenlee/Inventory_Kamera"],
          " of the ",
          ["original by Andrewthe13th", "https://github.com/Andrewthe13th/Inventory_Kamera"],
          " and contributors, with fixes from ",
          ["dmitry-shishkin's fork", "https://github.com/dmitry-shishkin/Inventory_Kamera"],
          ".",
        ],
      },
      {
        who: [["Irminsul", "https://github.com/konkers/irminsul"], " by konkers"],
        what: ["The other exporter uploads come from."],
      },
      {
        who: [["GOOD", "https://github.com/frzyc/genshin-optimizer"], " from Genshin Optimizer"],
        what: ["The file format of every upload."],
      },
      {
        who: [["UIGF", "https://uigf.org/"], " by UIGF-org"],
        what: ["The wish history file format the Wishes tab reads."],
      },
    ],
  },
];

/** The About page: an intro card, then cards (option B from .mockups/about-contact.html; the story is option A from .mockups/step13/about-features.html). */
export default function AboutPage() {
  return (
    <PageShell title="About Gacha Savior" panel="none">
      <div className="mx-auto grid w-full max-w-page grid-cols-1 gap-4 px-4 pt-5 sm:px-5 sm:pt-6 md:grid-cols-2 lg:px-[30px]">
        <section className="frame flex flex-wrap items-center gap-6 md:col-span-2">
          <Image
            src="/Pfp.jpg"
            alt="Randell's picture"
            width={128}
            height={128}
            className="h-[120px] w-[120px] shrink-0 rounded-full border-2 border-gold bg-muted object-cover outline outline-1 outline-offset-4 outline-line"
          />
          <div className="min-w-0 flex-[1_1_16rem]">
            <h2 className="font-display text-[26px] font-semibold tracking-[0.03em]">Hi, I&apos;m Randell Lapid</h2>
            <p className="mt-0.5 text-[13px] text-muted-foreground">
              B.S. in Computer Science, Cal State Fullerton
            </p>
            <p className="mt-3 text-ink-2">
              I build Gacha Savior in my free time.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <SocialLinks />
              <Button asChild variant="outline" className="gap-2">
                <a href={REPO_URL} target="_blank" rel="noopener noreferrer">
                  <CodeXml className="h-4 w-4" aria-hidden />
                  Site&apos;s source code
                </a>
              </Button>
            </div>
          </div>
        </section>

        <AboutCard icon={Gamepad2} title="Why I made it">
          <p>
            I play more gacha games than I probably should: Genshin Impact, Honkai: Star Rail, Zenless
            Zone Zero, Wuthering Waves and more. I wanted one place to see what&apos;s on an account at a
            glance.
          </p>
          <p>
            Today that means your characters, weapons and artifacts, a material planner for what&apos;s
            left to farm, and a wish history that keeps your pulls after the game&apos;s six-month limit.
          </p>
        </AboutCard>

        <AboutCard icon={CodeXml} title="Built with">
          <Tags items={BUILT_WITH} />
          <p className="!mb-1.5 !mt-3 text-muted-foreground">I also know</p>
          <Tags items={ALSO_KNOW} plain />
        </AboutCard>

        {/* Full width, one row per step, so a new version never leaves a gap beside a shorter card. */}
        <AboutCard icon={GraduationCap} title="How it started" wide>
          {/* A gold line with a diamond per step; the latest one filled, where the line ends. */}
          <ol>
            {STORY.map((step, i) => (
              <li
                key={step.title}
                className="relative py-[9px] pl-[30px] before:absolute before:left-[7px] before:top-5 before:h-full before:w-px before:bg-line last:before:hidden md:grid md:grid-cols-[200px_1fr] md:gap-5 lg:grid-cols-[240px_1fr] [&+li]:after:absolute [&+li]:after:left-[30px] [&+li]:after:right-0 [&+li]:after:top-0 [&+li]:after:h-px [&+li]:after:bg-line/35"
              >
                <span
                  aria-hidden
                  className={cn(
                    "ornament absolute left-[3px] top-4 h-[9px] w-[9px] rotate-45 border-[1.5px] border-gold",
                    i === STORY.length - 1 ? "bg-gold" : "ornament-hollow bg-card"
                  )}
                />
                <span className="block font-bold text-foreground">{step.title}</span>
                <span className="block">{step.text}</span>
              </li>
            ))}
          </ol>
        </AboutCard>

        <AboutCard icon={Sparkles} title="Get in touch" wide>
          <p>
            If you have an idea, find a bug or just want to say hi, the{" "}
            <Link href="/contact" className="font-bold text-gold underline underline-offset-2">
              Contact
            </Link>{" "}
            page has a form, my email and a place to report issues.
          </p>
        </AboutCard>

        {/* Not built yet, so it's a dashed strip like "More games soon" on Features. */}
        <Card className="md:col-span-2 flex flex-wrap items-center gap-x-4 gap-y-2 border-dashed border-input bg-transparent px-5 py-3">
          <div className="flex shrink-0 gap-2">
            {PLANNED_GAMES.map((game) => (
              <GameIcon key={game.id} game={game} size={28} className="opacity-75 grayscale" />
            ))}
          </div>
          <p className="text-sm text-ink-2">
            <span className="font-bold text-foreground">What&apos;s next:</span>{" "}
            I&apos;m planning to add Honkai: Star Rail and Zenless Zone Zero.
          </p>
        </Card>

        <Credits />
      </div>
    </PageShell>
  );
}

/** Who the site's game content, data and file formats come from (`/about#credits`, linked from the footer). */
function Credits() {
  return (
    <Card id="credits" className="scroll-mt-4 md:col-span-2">
      <IconCardHeader icon={Award} title="Credits" />
      <CardContent className="text-sm leading-relaxed text-ink-2">
        <p>
          Gacha Savior is an unofficial fan project, not affiliated with or endorsed by HoYoverse. It&apos;s built on
          other people&apos;s work:
        </p>
        <div className="mt-4 grid gap-x-6 gap-y-5 md:grid-cols-3">
          {CREDITS.map((group) => (
            <div key={group.title}>
              <h4 className="mb-2 border-b border-line pb-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                {group.title}
              </h4>
              <ul className="space-y-2">
                {group.items.map((item) => (
                  <li key={`${group.title}:${item.who.map((part) => (typeof part === "string" ? part : part[0])).join("")}`}>
                    <CreditText parts={item.who} />: <CreditText parts={item.what} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <p className="mt-4 border-t border-line pt-3 text-muted-foreground">
          The code libraries, fonts and tools are credited in the{" "}
          <ExternalLink href={README_CREDITS}>README on GitHub</ExternalLink>, with their licenses.
        </p>
      </CardContent>
    </Card>
  );
}

function CreditText({ parts }: { parts: (CreditLink | string)[] }) {
  return (
    <>
      {parts.map((part, i) =>
        typeof part === "string" ? (
          part
        ) : (
          <ExternalLink key={i} href={part[1]}>
            {part[0]}
          </ExternalLink>
        )
      )}
    </>
  );
}

function ExternalLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="font-bold text-gold underline underline-offset-2">
      {children}
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

function AboutCard({
  icon,
  title,
  wide = false,
  children,
}: {
  icon: CardIcon;
  title: string;
  /** Takes the whole row */
  wide?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Card className={wide ? "md:col-span-2" : undefined}>
      <IconCardHeader icon={icon} title={title} />
      <CardContent className="space-y-2 text-sm leading-relaxed text-ink-2">{children}</CardContent>
    </Card>
  );
}

function Tags({ items, plain = false }: { items: string[]; plain?: boolean }) {
  return (
    <ul className="flex flex-wrap gap-1.5">
      {items.map((item) => (
        <li
          key={item}
          className={
            plain
              ? "rounded-sm border border-input px-2.5 py-0.5 text-foreground"
              : "rounded-sm border border-line bg-accent px-2.5 py-0.5 font-bold text-accent-foreground"
          }
        >
          {item}
        </li>
      ))}
    </ul>
  );
}
