"use client";

import { useRef, useState, type RefObject } from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { ExternalTextLink, IrminsulLink, KameraLink } from "@/components/ExporterLinks";
import { useAuth } from "@/contexts/AuthContext";
import { useOffline } from "@/hooks/useConnection";
import { useGenshinData } from "@/hooks/useGenshinData";
import { GAMES } from "@/lib/games";
import { markGuideSeen } from "@/lib/guide";
import { cn } from "@/lib/utils";

/** The upload box's "choose a file", where "Upload my export" leaves focus. */
export const CHOOSE_EXPORT_ID = "choose-export";

const TITLES = ["Get your export", "Upload it", "Find your way around"];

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

/**
 * The three-step "Quick guide" (`.mockups/quick-guide.html`): get an export,
 * upload it, find the pages. A tap outside doesn't close it, and any way of
 * closing it marks it seen for the signed-in account.
 */
export default function QuickGuide({
  open,
  onOpenChange,
  onCloseFocus,
  signedOut,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Puts focus back where the guide was opened from */
  onCloseFocus: () => void;
  /** For a page that knows before the login has been read; otherwise the login decides */
  signedOut?: boolean;
}) {
  const { user } = useAuth();
  const titleRef = useRef<HTMLHeadingElement>(null);
  /** Where focus goes once it has closed, when that isn't where it was opened from */
  const after = useRef<"upload" | "leave" | null>(null);

  const close = () => {
    if (user) markGuideSeen(user.uid);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : close())}>
      <DialogContent
        aria-describedby={undefined}
        className="max-h-[90dvh] max-w-[calc(100%-2rem)] gap-0 overflow-y-auto p-4 sm:max-w-md sm:p-6"
        onInteractOutside={(event) => event.preventDefault()}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          titleRef.current?.focus();
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          const next = after.current;
          after.current = null;
          if (next === "leave") return;
          if (next === "upload") document.getElementById(CHOOSE_EXPORT_ID)?.focus();
          else onCloseFocus();
        }}
      >
        <Steps
          signedOutHint={signedOut}
          titleRef={titleRef}
          onClose={close}
          onLeave={(to) => {
            after.current = to;
            close();
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

/** Inside the dialog, so it starts at step 1 each time the guide opens. */
function Steps({
  signedOutHint,
  titleRef,
  onClose,
  onLeave,
}: {
  signedOutHint?: boolean;
  titleRef: RefObject<HTMLHeadingElement | null>;
  onClose: () => void;
  onLeave: (to: "upload" | "leave") => void;
}) {
  const [step, setStep] = useState(0);
  const { user, loading: authLoading } = useAuth();
  const { data, loading, loadError } = useGenshinData();
  const offline = useOffline();
  const pathname = usePathname();
  const router = useRouter();
  const signedOut = signedOutHint ?? (!authLoading && !user);
  const nothingUploaded = !!user && !loading && !data && !loadError && !offline;
  const last = step === TITLES.length - 1;

  const go = (next: number) => {
    // The new title is on the page before it takes focus, so it's read out.
    flushSync(() => setStep(next));
    titleRef.current?.focus();
  };

  const upload = () => {
    if (pathname === "/genshin") onLeave("upload");
    else {
      onLeave("leave");
      router.push("/genshin");
    }
  };

  const button = "min-h-11 sm:min-h-10";

  return (
    <>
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

      <div className="mt-3 text-sm leading-relaxed text-ink-2">
        {step === 0 && (
          <p>
            An export is a file that lists your characters, weapons and artifacts. You make one on a PC: run <KameraLink /> with
            Genshin Impact open, or start <IrminsulLink /> before you log in to the game. Export in the <b>GOOD</b> format to get
            a .json file.
          </p>
        )}
        {step === 1 && (
          <p>
            {signedOut ? (
              <>
                <Link
                  href="/create-account"
                  onClick={() => onLeave("leave")}
                  className="font-semibold text-gold underline underline-offset-2"
                >
                  Create an account
                </Link>
                , then drop
              </>
            ) : (
              "Drop"
            )}{" "}
            the .json file on the Genshin overview, or press <b>choose a file</b> there. It&apos;s saved to your account. To update
            later, press <b>Upload new export</b>.
          </p>
        )}
        {last && (
          <>
            <p>These are the pages under Genshin Impact.</p>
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
          <Button type="button" variant="ghost" onClick={onClose} className={cn(button, "-ml-2 mr-auto text-muted-foreground")}>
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
            <Link href="/create-account" onClick={() => onLeave("leave")}>
              Create account
            </Link>
          </Button>
        ) : (
          <Button type="button" onClick={nothingUploaded ? upload : onClose} className={button}>
            {nothingUploaded ? "Upload my export" : "Done"}
          </Button>
        )}
      </div>
    </>
  );
}
