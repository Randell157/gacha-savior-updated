"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { ExternalTextLink, IrminsulLink, KameraLink } from "@/components/ExporterLinks";
import QuickGuideArt from "@/components/QuickGuideArt";
import { useAuth } from "@/contexts/AuthContext";
import { useOffline } from "@/hooks/useConnection";
import { useGenshinData } from "@/hooks/useGenshinData";
import { GAMES } from "@/lib/games";
import { markGuideSeen, spotLayout } from "@/lib/guide";
import { cn } from "@/lib/utils";

/** The upload box's "choose a file", where "Upload my export" leaves focus. */
export const CHOOSE_EXPORT_ID = "choose-export";

const TITLES = ["Get your export", "Upload it", "Find your way around"];

/** What steps 2 and 3 point at on the overview: `data-guide` in the upload box, the upload bar and the top bar. */
const TARGETS = [null, "upload", "pages"];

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
  "/genshin/endgame": "Abyss, Theater and Stygian readiness",
};

const PAGES = GAMES.find((game) => game.id === "genshin")?.sections ?? [];

/** A step's pointing layout; "measuring" draws the card without its drawing to see if it fits. */
type Spot = ReturnType<typeof spotLayout> | "measuring";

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
  const [step, setStep] = useState(0);
  const [spot, setSpot] = useState<Spot>(null);
  const { user, loading: authLoading } = useAuth();
  const { data, loading, loadError } = useGenshinData();
  const offline = useOffline();
  const pathname = usePathname();
  const router = useRouter();
  const cardRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  /** Where focus goes once it has closed, when that isn't where it was opened from */
  const after = useRef<"upload" | "leave" | null>(null);

  const signedOut = signedOutHint ?? (!authLoading && !user);
  const nothingUploaded = !!user && !loading && !data && !loadError && !offline;
  // Offline the upload is switched off, so there's nothing to point at.
  const canPoint = pathname === "/genshin" && !!user && !loading && !offline;
  const last = step === TITLES.length - 1;

  /** Draws `next`'s pointing layout if it has one and it fits; its drawing otherwise. */
  const layOut = (next: number) => {
    const name = canPoint ? TARGETS[next] : null;
    flushSync(() => {
      setStep(next);
      setSpot(name ? "measuring" : null);
    });
    const card = cardRef.current;
    if (!name || !card) return;
    // Both targets are at the top of the page.
    window.scrollTo(0, 0);
    const target = [...document.querySelectorAll(`[data-guide="${name}"]`)].find((el) => el.getClientRects().length > 0);
    flushSync(() =>
      setSpot(
        target
          ? spotLayout(
              target.getBoundingClientRect(),
              { width: card.offsetWidth, height: card.offsetHeight },
              { width: document.documentElement.clientWidth, height: window.innerHeight }
            )
          : null
      )
    );
  };

  const go = (next: number) => {
    // The new title is on the page before it takes focus, so it's read out.
    layOut(next);
    titleRef.current?.focus();
  };

  // Follow the target when the window or the page under the guide changes size.
  const follow = useEffectEvent(() => layOut(step));
  const pointing = open && canPoint && step > 0;
  useEffect(() => {
    if (!pointing) return;
    const onResize = () => follow();
    window.addEventListener("resize", onResize);
    const main = document.getElementById("main");
    const observer = new ResizeObserver(onResize);
    if (main) observer.observe(main);
    return () => {
      window.removeEventListener("resize", onResize);
      observer.disconnect();
    };
  }, [pointing]);

  // The page behind can't take a file while the guide is over it, and the browser would open it instead.
  useEffect(() => {
    if (!open) return;
    const block = (event: DragEvent) => event.preventDefault();
    window.addEventListener("dragover", block);
    window.addEventListener("drop", block);
    return () => {
      window.removeEventListener("dragover", block);
      window.removeEventListener("drop", block);
    };
  }, [open]);

  const close = () => {
    if (user) markGuideSeen(user.uid);
    onOpenChange(false);
  };
  const leave = (to: "upload" | "leave") => {
    after.current = to;
    close();
  };
  const upload = () => {
    if (pathname === "/genshin") leave("upload");
    else {
      leave("leave");
      router.push("/genshin");
    }
  };

  // Going offline or leaving the overview drops the pointing at once, rather than leaving it where it was.
  const activeSpot = canPoint ? spot : null;
  const spotted = activeSpot && activeSpot !== "measuring" ? activeSpot : null;
  const points = !!activeSpot;
  const phone = typeof window !== "undefined" && window.innerWidth < 640;
  const button = "min-h-11 sm:min-h-10";

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : close())}>
      <DialogContent
        ref={cardRef}
        aria-describedby={undefined}
        className="max-h-[90dvh] max-w-[calc(100%-2rem)] gap-0 overflow-y-auto p-4 sm:max-w-md sm:p-6"
        style={spotted ? { top: spotted.cardCenter } : undefined}
        // With a ring, its shadow dims the page and leaves the target clear.
        overlayClassName={spotted ? "bg-transparent" : undefined}
        overlayChildren={
          spotted && (
            <div aria-hidden>
              <div
                className="absolute border-2 border-rail-gold shadow-[0_0_0_200vmax_rgb(0_0_0/0.8)]"
                style={{
                  left: spotted.target.left - 4,
                  top: spotted.target.top - 4,
                  width: spotted.target.width + 8,
                  height: spotted.target.height + 8,
                }}
              />
              <svg className="absolute inset-0 h-full w-full fill-none stroke-rail-gold">
                <path d={spotted.arrow} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
          )
        }
        onInteractOutside={(event) => event.preventDefault()}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          titleRef.current?.focus();
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          // Gone from the screen, so it starts at step 1 next time.
          setStep(0);
          setSpot(null);
          const next = after.current;
          after.current = null;
          if (next === "leave") return;
          if (next === "upload") document.getElementById(CHOOSE_EXPORT_ID)?.focus();
          else onCloseFocus();
        }}
      >
        <div aria-hidden className="mb-3 flex items-center gap-2 pr-8 text-xs font-semibold text-muted-foreground">
          {TITLES.map((title, i) => (
            <span key={title} className={cn("ornament h-[9px] w-[9px] rotate-45 border border-gold", i === step && "bg-gold")} />
          ))}
          <span className="ml-1.5">
            Step {step + 1} of {TITLES.length}
          </span>
        </div>
        <DialogTitle
          ref={titleRef}
          tabIndex={-1}
          className="pr-8 font-display text-xl font-semibold leading-tight tracking-[0.03em] outline-none"
        >
          <span className="sr-only">
            Step {step + 1} of {TITLES.length}:{" "}
          </span>
          {TITLES[step]}
        </DialogTitle>

        {!points && <QuickGuideArt step={step} />}

        <div className="mt-3 text-sm leading-relaxed text-ink-2">
          {step === 0 && (
            <p>
              An export is a file that lists your characters, weapons and artifacts. You make one on a PC: run <KameraLink />{" "}
              with Genshin Impact open, or start <IrminsulLink /> before you log in to the game. Export in the <b>GOOD</b> format
              to get a .json file.
            </p>
          )}
          {step === 1 &&
            (points ? (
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
                      onClick={() => leave("leave")}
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
            ))}
          {last && (
            <>
              <p>
                {points ? `Your Genshin pages are in ${phone ? "the ☰ menu" : "the top bar"}.` : "These are the pages under Genshin Impact."}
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
          )}
        </div>

        <div className="mt-5 flex items-center justify-end gap-2">
          {!last && (
            <Button type="button" variant="ghost" onClick={close} className={cn(button, "-ml-2 mr-auto text-muted-foreground")}>
              Skip
            </Button>
          )}
          {step > 0 && (
            <Button type="button" variant="outline" onClick={() => go(step - 1)} className={button}>
              Back
            </Button>
          )}
          {!last ? (
            <Button type="button" onClick={() => go(step + 1)} className={button}>
              Next
            </Button>
          ) : signedOut ? (
            <Button asChild className={button}>
              <Link href="/create-account" onClick={() => leave("leave")}>
                Create account
              </Link>
            </Button>
          ) : (
            <Button type="button" onClick={nothingUploaded ? upload : close} className={button}>
              {nothingUploaded ? "Upload my export" : "Done"}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
