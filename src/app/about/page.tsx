import Image from "next/image";
import Link from "next/link";
import { CodeXml, Gamepad2, GraduationCap, Sparkles } from "lucide-react";
import PageShell from "@/components/PageShell";
import SocialLinks from "@/components/SocialLinks";
import GameIcon from "@/components/GameIcon";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { GAMES } from "@/lib/games";
import { cn } from "@/lib/utils";

const REPO_URL = "https://github.com/Randell157/gacha-savior-updated";

const BUILT_WITH = ["TypeScript", "React", "Next.js", "Tailwind CSS", "Firebase"];
const ALSO_KNOW = ["C++", "Java", "Python"];

const STORY = [
  { title: "CS capstone at CSUF", text: "The first version, with characters, weapons and artifacts." },
  { title: "Rebuilt as a personal project", text: "A new design and wish history." },
  { title: "Version 1.0, November 2026", text: "Live, with the code public on GitHub." },
  { title: "Version 1.1, November 2026", text: "Team showcases, build cards and the material planner, plus security fixes." },
  { title: "Version 1.2, November 2026", text: "Today's farming list, artifact cleanup, notes and tags, quick search and the year in review." },
  { title: "Version 1.3, November 2026", text: "The Codex redesign: a new look across every page, with gold pity bars and a themed year in review." },
  { title: "Version 1.4, December 2026", text: "The Materials tab, collection progress, an account timeline with owned dates, build card shapes and a spreadsheet download." },
  { title: "Version 1.5, December 2026", text: "An artifact score for each character, a banner history with your own pulls, and pull savings that can fill in from an Inventory Kamera scan." },
];

const PLANNED_GAMES = GAMES.filter((game) => !game.href);

/** The About page: an intro card, then cards (option B from .mockups/about-contact.html). */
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
            <h2 className="font-display text-[26px] font-semibold tracking-[0.03em]">Hi, I&apos;m Randell</h2>
            <p className="mt-0.5 text-[13px] text-muted-foreground">
              B.S. in Computer Science, Cal State Fullerton
            </p>
            <p className="mt-3 text-ink-2">
              I&apos;m Randell Lapid. I build Gacha Savior in my free time.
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

        <AboutCard icon={GraduationCap} title="How it started">
          {/* A gold line with a diamond per step; the latest one filled. */}
          <ol className="relative mt-1 pl-1 before:absolute before:bottom-2 before:left-[7px] before:top-2 before:w-px before:bg-line">
            {STORY.map((step, i) => (
              <li key={step.title} className="relative pb-3 pl-[26px] last:pb-0">
                <span
                  aria-hidden
                  className={cn(
                    "ornament absolute left-0 top-[5px] h-2 w-2 rotate-45 border-[1.5px] border-gold",
                    i === STORY.length - 1 ? "bg-gold" : "ornament-hollow bg-card"
                  )}
                />
                <span className="block font-bold text-foreground">{step.title}</span>
                {step.text}
              </li>
            ))}
          </ol>
        </AboutCard>

        <AboutCard icon={CodeXml} title="Built with">
          <Tags items={BUILT_WITH} />
          <p className="!mb-1.5 !mt-3 text-muted-foreground">I also know</p>
          <Tags items={ALSO_KNOW} plain />
        </AboutCard>

        <AboutCard icon={Sparkles} title="Get in touch">
          <p>
            Ideas, bugs or just want to say hi? The{" "}
            <Link
              href="/contact"
              className="font-bold text-gold underline underline-offset-2"
            >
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
      </div>
    </PageShell>
  );
}

function AboutCard({
  icon: Icon,
  title,
  children,
}: {
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <Icon className="h-6 w-6 text-gold" aria-hidden />
        <CardTitle className="pt-2 font-display text-base tracking-[0.03em]">{title}</CardTitle>
      </CardHeader>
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
