"use client";

import { useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ExternalTextLink, IrminsulLink, KameraLink } from "@/components/ExporterLinks";
import QuickGuideArt from "@/components/QuickGuideArt";
import SteppedGuideDialog, { type SteppedGuideStep } from "@/components/SteppedGuideDialog";
import { useAuth } from "@/contexts/AuthContext";
import { useOffline } from "@/hooks/useConnection";
import { useGenshinData } from "@/hooks/useGenshinData";
import { GAMES } from "@/lib/games";
import { markGuideSeen } from "@/lib/guide";

/** The upload box's "choose a file", where "Upload my export" leaves focus. */
export const CHOOSE_EXPORT_ID = "choose-export";

/** One line for each Genshin page, by its address; the names come from `GAMES`. */
const PAGE_LINES: Record<string, React.ReactNode> = {
  "/genshin": "Your counts and team showcase",
  "/genshin/characters": "Who you own and how they're built",
  "/genshin/weapons": "Every copy you own",
  "/genshin/artifacts": "Sets, scores and cleanup",
  "/genshin/materials": "What's in your bag",
  "/genshin/wishes": (
    <>
      Pity and history, from a <ExternalTextLink href="https://paimon.moe">paimon.moe</ExternalTextLink> or{" "}
      <ExternalTextLink href="https://uigf.org/">UIGF</ExternalTextLink> file
    </>
  ),
  "/genshin/planner": "What you still need to level up",
  "/genshin/timeline": "How your account has grown",
  "/genshin/teams": "Your 4-character teams and endgame lineups",
  "/genshin/endgame": "Abyss, Theater and Stygian readiness",
};

const PAGES = GAMES.find((game) => game.id === "genshin")?.sections ?? [];

/**
 * The three-step "Quick guide" (`.mockups/quick-guide.html`): get an export,
 * upload it, find the pages. On the signed-in Genshin overview, steps 2 and 3
 * point at the upload box and the top bar (`.mockups/quick-guide-visuals.html`);
 * elsewhere, or without room, they show a drawing. A tap outside doesn't close
 * it, and any way of closing it marks it seen for the signed-in account.
 */
export default function QuickGuide({
  open,
  onOpenChange,
  onCloseFocus,
  signedOut: signedOutHint,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Puts focus back where the guide was opened from */
  onCloseFocus: () => void;
  /** For a page that knows before the login has been read; otherwise the login decides */
  signedOut?: boolean;
}) {
  const { user, loading: authLoading } = useAuth();
  const { data, loading, loadError } = useGenshinData();
  const offline = useOffline();
  const pathname = usePathname();
  const router = useRouter();
  /** Where focus goes once it has closed, when that isn't where it was opened from */
  const after = useRef<"upload" | "leave" | null>(null);

  const signedOut = signedOutHint ?? (!authLoading && !user);
  const nothingUploaded = !!user && !loading && !data && !loadError && !offline;
  // Offline the upload is switched off, so there's nothing to point at.
  const canPoint = pathname === "/genshin" && !!user && !loading && !offline;
  const phone = typeof window !== "undefined" && window.innerWidth < 640;

  const leave = (to: "upload" | "leave", close: () => void) => {
    after.current = to;
    close();
  };

  const upload = (close: () => void) => {
    if (pathname === "/genshin") leave("upload", close);
    else {
      leave("leave", close);
      router.push("/genshin");
    }
  };

  const steps: SteppedGuideStep[] = [
    {
      title: "Get your export",
      art: <QuickGuideArt step={0} />,
      body: (
        <p>
          An export is a file that lists your characters, weapons and artifacts. You make one on a PC: run <KameraLink /> with
          Genshin Impact open, or start <IrminsulLink /> before you log in to the game. Export in the <b>GOOD</b> format to get
          a .json file.
        </p>
      ),
    },
    {
      title: "Upload it",
      target: "upload",
      art: <QuickGuideArt step={1} />,
      body: (points) =>
        points ? (
          data ? (
            <p>
              To update your data, close this guide, press <b>Upload new export</b> and choose the new .json file.
            </p>
          ) : (
            <p>
              Close this guide, then drop your .json file in the upload box, or press <b>choose a file</b>. To update later,
              press <b>Upload new export</b>.
            </p>
          )
        ) : (
          <p>
            {signedOut ? (
              <>
                <Link
                  href="/create-account"
                  onClick={() => {
                    after.current = "leave";
                    if (user) markGuideSeen(user.uid);
                    onOpenChange(false);
                  }}
                  className="font-semibold text-gold underline underline-offset-2"
                >
                  Create an account
                </Link>
                , then drop
              </>
            ) : (
              "Drop"
            )}{" "}
            the .json file on the Genshin overview, or press <b>choose a file</b> there. It&apos;s saved to your account. To
            update later, press <b>Upload new export</b>.
          </p>
        ),
    },
    {
      title: "Find your way around",
      target: "pages",
      art: <QuickGuideArt step={2} />,
      body: (points) => (
        <>
          <p>
            {points
              ? `Your Genshin pages are in ${phone ? "the ☰ menu" : "the top bar"}.`
              : "These are the pages under Genshin Impact."}
          </p>
          <ul className="mt-2">
            {PAGES.map((page) => (
              <li key={page.href} className="flex gap-2.5 border-b border-line/45 py-1 text-[13px]">
                <b className="w-[5.5rem] shrink-0 text-foreground">{page.label}</b>
                <span>{PAGE_LINES[page.href]}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2.5 text-xs text-muted-foreground">
            You can open this guide again from {signedOut ? "the Features page" : "your account menu"}.
          </p>
        </>
      ),
    },
  ];

  return (
    <SteppedGuideDialog
      open={open}
      onOpenChange={onOpenChange}
      onClose={() => {
        if (user) markGuideSeen(user.uid);
      }}
      onCloseFocus={() => {
        const next = after.current;
        after.current = null;
        if (next === "leave") return;
        if (next === "upload") document.getElementById(CHOOSE_EXPORT_ID)?.focus();
        else onCloseFocus();
      }}
      canPoint={canPoint}
      steps={steps}
      lastAction={(close, button) =>
        signedOut ? (
          <Button asChild className={button}>
            <Link href="/create-account" onClick={() => leave("leave", close)}>
              Create account
            </Link>
          </Button>
        ) : (
          <Button type="button" onClick={nothingUploaded ? () => upload(close) : close} className={button}>
            {nothingUploaded ? "Upload my export" : "Done"}
          </Button>
        )
      }
    />
  );
}
