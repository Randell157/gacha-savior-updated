"use client";

import { useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { loadSavedPage } from "@/lib/offlineNavigation";
import { Button } from "@/components/ui/button";
import { PageFrame } from "@/components/PageShell";
import { IrminsulLink, KameraLink } from "@/components/ExporterLinks";
import { FeatureGrid, SampleDashboard } from "@/components/GenshinFeatures";
import { GENSHIN_CHARACTERS } from "@/lib/genshinCharacters";
import { RAIL_FOCUS } from "@/components/railStyles";
import { cn } from "@/lib/utils";

const WALL_SIZE = 60;

// The portrait wall: characters in a fixed scrambled order so neighbours aren't alphabetical. Every fifth one is greyed out,
// like an unowned character on the Characters page.
const WALL = GENSHIN_CHARACTERS.map((c, i) => ({ ...c, order: (i * 37) % 101 }))
  .sort((a, b) => a.order - b.order)
  .slice(0, WALL_SIZE)
  .map((c, i) => ({ ...c, owned: i % 5 !== 3 }));

const STEPS = [
  {
    title: "Scan your account",
    text: (
      <>
        Run <KameraLink /> with Genshin Impact open, or start <IrminsulLink /> before you log in to the game. It saves a .json
        file.
      </>
    ),
  },
  {
    title: "Upload it here",
    text: "Your data is saved to your account, so it's there on any device you log in on.",
  },
  {
    title: "Look around",
    text: "Browse the roster, open any character, and pin your favorite team to your Genshin overview.",
  },
];

/** The gold button on the home page's two dark bands. */
function CreateAccountButton() {
  return (
    <Button asChild className={cn("bg-rail-gold text-rail hover:bg-rail-gold/90", RAIL_FOCUS)}>
      <Link href="/create-account">Create an account</Link>
    </Button>
  );
}

export default function Home() {
  const { user, loading } = useAuth();
  const router = useRouter();

  // Signed-in visitors go straight to their dashboard.
  useEffect(() => {
    if (!loading && user && !loadSavedPage("/dashboard", { replace: true })) router.replace("/dashboard");
  }, [loading, user, router]);

  return (
    <PageFrame>
      {/* Night in both themes, like the top bar (Codex, .mockups/pages1.html). */}
      <section className="relative min-h-[28rem] overflow-hidden border-b border-rail-line bg-rail text-rail-foreground sm:min-h-[30rem]">
        <div
          aria-hidden
          className="absolute inset-x-0 top-0 grid grid-cols-6 gap-1.5 p-2.5 sm:grid-cols-8 sm:gap-2 md:grid-cols-10 lg:grid-cols-12"
        >
          {WALL.map((c, i) => (
            <div
              key={c.key}
              style={{ animationDelay: `${(i % 12) * 40}ms` }}
              className={cn(
                "wall-in relative aspect-square overflow-hidden rounded-br-[10px] border bg-rail-foreground/5",
                c.rarity === 5 ? "border-[#8a6d2a]" : "border-rail-line",
                !c.owned && "opacity-35 grayscale"
              )}
            >
              <Image
                src={`/character-portraits/${c.iconFile}`}
                alt=""
                fill
                sizes="(min-width: 1024px) 8vw, (min-width: 640px) 12vw, 16vw"
                className="object-cover"
              />
            </div>
          ))}
        </div>
        <div className="absolute inset-0 bg-gradient-to-t from-rail from-10% via-rail/90 to-rail/25" />
        <div className="relative flex min-h-[28rem] items-end sm:min-h-[30rem]">
          <div className="mx-auto w-full max-w-page px-4 pb-9 sm:px-5 sm:pb-11 lg:px-[30px]">
            <h1 className="max-w-2xl font-display text-[2rem] font-semibold leading-[1.12] tracking-[0.02em] text-[#f6ecd2] sm:text-hero">
              Which of your characters did you actually build?
            </h1>
            <p className="mt-3.5 max-w-xl text-[17px] text-rail-muted">
              Upload your Genshin export to see your whole roster, with levels, talents, weapons and artifacts.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <CreateAccountButton />
              <Button
                asChild
                variant="outline"
                className={cn("border-rail-muted text-rail-foreground hover:bg-rail-foreground/10 hover:text-rail-foreground", RAIL_FOCUS)}
              >
                <Link href="#sample">Try the sample account</Link>
              </Button>
            </div>
            <p className="mt-4 text-sm text-rail-muted">
              Already have an account?{" "}
              <Link href="/login" className={cn("rounded-sm font-bold text-rail-foreground underline underline-offset-2", RAIL_FOCUS)}>
                Log in
              </Link>
            </p>
          </div>
        </div>
      </section>
      <div className="mx-auto grid w-full max-w-page gap-12 px-4 pb-12 sm:px-5 lg:px-[30px]">
        <ol className="grid border-b border-line md:grid-cols-3">
          {STEPS.map((step, i) => (
            <li
              key={step.title}
              className="grid grid-cols-[44px_1fr] gap-3 border-line/50 py-5 max-md:[&+li]:border-t md:py-7 md:pr-6 md:[&+li]:border-l md:[&+li]:pl-6"
            >
              <span aria-hidden className="m-1 grid h-[34px] w-[34px] rotate-45 place-items-center border-[1.5px] border-gold">
                <span className="-rotate-45 font-display text-[15px] font-semibold text-gold">{i + 1}</span>
              </span>
              <span>
                <span className="sr-only">Step {i + 1}: </span>
                <span className="block font-bold">{step.title}</span>
                <span className="mt-1 block text-sm text-ink-2">{step.text}</span>
              </span>
            </li>
          ))}
        </ol>
        <section id="features" aria-labelledby="features-title" className="scroll-mt-4">
          <h2 id="features-title" className="section-title">
            What you can do
          </h2>
          <p className="mb-4 mt-1 text-ink-2">The main things you can do with your Genshin export.</p>
          <FeatureGrid />
        </section>
        <section id="sample" aria-labelledby="sample-title" className="min-w-0 scroll-mt-4">
          <h2 id="sample-title" className="section-title">
            Try it with a sample account
          </h2>
          <p className="mb-4 mt-1 text-ink-2">
            This is the real Genshin overview with a made-up account. Press a character to see their card, or Edit showcase to change the slots.
          </p>
          <div className="frame p-4 sm:p-6">
            <SampleDashboard />
          </div>
        </section>
      </div>
      <section className="border-t border-rail-line bg-rail text-rail-foreground">
        <div className="mx-auto flex max-w-page flex-wrap items-center justify-between gap-4 px-4 py-9 sm:px-5 lg:px-[30px]">
          <div className="min-w-[16rem] flex-1">
            <h2 className="font-display text-[22px] font-semibold tracking-[0.03em] text-[#f6ecd2]">
              Ready to see your own account?
            </h2>
            <p className="mt-1 text-sm text-rail-muted">It takes one export file and about a minute.</p>
          </div>
          <CreateAccountButton />
        </div>
      </section>
    </PageFrame>
  );
}
