"use client";

import { useRef, useState } from "react";
import { ArrowLeftRight, HelpCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ExternalTextLink } from "@/components/ExporterLinks";
import PageGuideArt, { type GuidePageId } from "@/components/PageGuideArt";
import SteppedGuideDialog, { type SteppedGuideStep } from "@/components/SteppedGuideDialog";

export type GuidePageState = "data" | "empty" | "signedOut";

const PAGE_NAMES: Record<GuidePageId, string> = {
  wishes: "Wishes",
  planner: "Planner",
  artifacts: "Artifacts",
  endgame: "Endgame modes",
  teams: "My teams",
};

function buildSteps(page: GuidePageId, state: GuidePageState): SteppedGuideStep[] {
  if (page === "wishes") {
    const paimon = <ExternalTextLink href="https://paimon.moe">paimon.moe</ExternalTextLink>;
    const uigf = <ExternalTextLink href="https://uigf.org/">UIGF</ExternalTextLink>;
    return [
      {
        title: "Import your wish history",
        art: <PageGuideArt page="wishes" step={0} />,
        body:
          state === "signedOut" ? (
            <p>
              This page shows a sample wish history while you&apos;re logged out. Log in to import your own from {paimon}{" "}
              (.xlsx) or a {uigf} tool (.json). The game only shows six months of wishes, but the ones you import stay here.
            </p>
          ) : state === "empty" ? (
            <p>
              Export your wish history from {paimon} (.xlsx) or a {uigf} tool (.json). Then drop the file in the box or choose
              it. The game only shows six months of wishes, but the ones you import stay here.
            </p>
          ) : (
            <p>
              Export your wish history from {paimon} (.xlsx) or a {uigf} tool (.json), then press{" "}
              <b>Import a newer export</b>. The game only shows six months of wishes, but the ones you import stay here.
            </p>
          ),
      },
      {
        title: "Switch views",
        target: "wishes-views",
        art: <PageGuideArt page="wishes" step={1} />,
        body: (
          <p>
            <b>History</b> shows your pity, 50/50 record and wishes per month. <b>Banners</b> groups your wishes by banner.{" "}
            <b>Pull savings</b> guesses how many wishes you&apos;ll have by a date you pick. Open{" "}
            <b>How to use Pull savings</b> there to see the math. The <b>Year in review</b> button sums up a full year.
          </p>
        ),
      },
      {
        title: "Update or back up",
        art: <PageGuideArt page="wishes" step={2} />,
        body:
          state === "signedOut" ? (
            <p>
              Once you log in and import your wishes, you can import a newer file any time to add only new pulls, or press{" "}
              <b>Download</b> to save a UIGF backup.
            </p>
          ) : state === "empty" ? (
            <p>
              After your first import, you can import a newer file any time with <b>Import a newer export</b>. It only adds new
              wishes and keeps the old ones. Press <b>Download</b> to save a UIGF backup of your history.
            </p>
          ) : (
            <p>
              You can import a newer file any time with <b>Import a newer export</b>. It only adds new wishes and keeps the old
              ones. Press <b>Download</b> to save a UIGF backup of your history.
            </p>
          ),
      },
    ];
  }

  if (page === "planner") {
    return [
      {
        title: "Add characters or weapons",
        target: "planner-add",
        art: <PageGuideArt page="planner" step={0} />,
        body:
          state === "signedOut" ? (
            <p>
              Log in and upload an export on the Genshin overview first. Then press <b>Add a character</b> or{" "}
              <b>Add a weapon</b> and set the level and talent goals you want.
            </p>
          ) : state === "empty" ? (
            <p>
              Upload an export on the Genshin overview first. Then press <b>Add a character</b> or <b>Add a weapon</b> and set
              the level and talent goals you want.
            </p>
          ) : (
            <p>
              Press <b>Add a character</b> or <b>Add a weapon</b>. Then set the level and talent goals you want. The planner
              checks them against the materials in your latest upload.
            </p>
          ),
      },
      {
        title: "See what you're short on",
        art: <PageGuideArt page="planner" step={1} />,
        body: (
          <p>
            All plans that are on add up into one list. It shows what you own, what you can craft from lower tiers and what you
            still need. <b>Farming today</b> shows which domains are open today.
          </p>
        ),
      },
      {
        title: "Pause or change plans",
        art: <PageGuideArt page="planner" step={2} />,
        body: (
          <p>
            Switch a plan off to leave it out of the totals without deleting it. Press <b>Edit</b> to change its goals. After
            you farm, upload a new export to update your counts.
          </p>
        ),
      },
    ];
  }

  if (page === "artifacts") {
    return [
      {
        title: "Four ways to browse",
        target: "artifacts-show",
        art: <PageGuideArt page="artifacts" step={0} />,
        body: (
          <p>
            <b>Equipped</b> groups pieces by character and lets you search by name. <b>All</b> and <b>Unequipped</b> let you
            filter and sort every piece, or only the spares. <b>Cleanup</b> lists pieces you may not need.
          </p>
        ),
      },
      {
        title: "Filter and read Crit Value",
        art: <PageGuideArt page="artifacts" step={1} />,
        body: (
          <p>
            Under <b>All</b> and <b>Unequipped</b>, filter by set, slot, main stat, lock status, rarity or score tier. Crit
            Value (CV) is (2 × CRIT Rate) + CRIT DMG, counted from a piece&apos;s substats. It helps you find strong crit
            pieces fast.
          </p>
        ),
      },
      {
        title: "Clean up extras safely",
        art: <PageGuideArt page="artifacts" step={2} />,
        body: (
          <p>
            <b>Cleanup</b> lists unlocked pieces that are beaten by a better one, weak at +0, or 4★ or lower. Mark a piece{" "}
            <b>Keep</b> and Cleanup leaves it out. Open <b>What the reasons mean</b> to see the full rules.
          </p>
        ),
      },
    ];
  }

  /** What a visitor without an upload does first */
  const firstUpload =
    state === "signedOut" ? "Log in and upload an export on the Genshin overview" : "Upload an export on the Genshin overview";
  const swapIcon = (
    <>
      <ArrowLeftRight className="inline h-3.5 w-3.5 align-[-0.125em] text-gold" aria-hidden="true" />
      <span className="sr-only">swap</span>
    </>
  );

  if (page === "teams") {
    return [
      {
        title: "Build your own teams",
        target: "teams-new",
        art: <PageGuideArt page="teams" step={0} />,
        body: (
          <p>
            {state === "data" ? (
              <>
                Press <b>New team</b>, name it and pick up to 4 characters from your latest upload.
              </>
            ) : (
              <>
                {firstUpload} first. Then press <b>New team</b>, name it and pick up to 4 characters.
              </>
            )}{" "}
            You can save up to 20 teams. Only you can see them, and they don&apos;t appear on your public profile.
          </p>
        ),
      },
      {
        title: "Start from a KQM team",
        target: "teams-suggest",
        art: <PageGuideArt page="teams" step={1} />,
        body: (
          <p>
            Press <b>Suggest a team</b> and choose a character to build around. You&apos;ll see KQM team ideas made from
            characters you own. Press <b>Save team</b> to keep one, or <b>Edit first</b> to change it before you save.
          </p>
        ),
      },
      {
        title: "Swap in your own picks",
        art: <PageGuideArt page="teams" step={2} />,
        body: (
          <p>
            Select a character marked {swapIcon} to see who else you own that the guide suggests. Press{" "}
            <b>Choose another character…</b> to use anyone else you own. If the guide doesn&apos;t list them, the card tags
            them <b>Your pick</b>. You can&apos;t swap <b>Core</b> characters or the one you build around.
          </p>
        ),
      },
      {
        title: "Group them into lineups",
        target: "teams-views",
        art: <PageGuideArt page="teams" step={3} />,
        body: (
          <p>
            Switch to <b>Lineups</b> and press <b>New lineup</b>. Pick 2 teams for Spiral Abyss or 3 for Stygian Onslaught.
            You can save up to 10 lineups. You can also save one straight from Endgame.
          </p>
        ),
      },
      {
        title: "Catch repeats and missing gear",
        art: <PageGuideArt page="teams" step={4} />,
        body: (
          <p>
            A lineup flags characters on more than one team. The Traveler counts once, whatever the element. Team and lineup
            cards also warn you if a character is below Lv. 80, has no weapon or has fewer than 5 artifacts.
          </p>
        ),
      },
    ];
  }

  // Endgame
  return [
    {
      title: "Pick a mode",
      target: "endgame-mode",
      art: <PageGuideArt page="endgame" step={0} />,
      body: (
        <p>
          Switch between <b>Spiral Abyss</b>, <b>Imaginarium Theater</b> and <b>Stygian Onslaught</b> to see what&apos;s
          running now and its rules.
        </p>
      ),
    },
    {
      title: "Check who is ready",
      art: <PageGuideArt page="endgame" step={1} />,
      body: (
        <p>
          {state === "data"
            ? "Each mode checks your characters' levels and elements, so you can see who is ready and what you're missing."
            : `${firstUpload}. Each mode then checks your characters' levels and elements.`}{" "}
          Talents and artifacts aren&apos;t checked.
        </p>
      ),
    },
    {
      title: "Get team ideas",
      art: <PageGuideArt page="endgame" step={2} />,
      body: (
        <p>
          {state === "data"
            ? "In Spiral Abyss or Stygian Onslaught, select"
            : "Once your characters show up, go to Spiral Abyss or Stygian Onslaught and select"}{" "}
          a character to see KQM teams made from characters you own. In a team, select a character marked {swapIcon} to swap in
          anyone you own, even outside the guide. Press the team&apos;s <b>Pick</b> button or <b>Save to My teams</b>.
        </p>
      ),
    },
    {
      title: "Save your picks",
      art: <PageGuideArt page="endgame" step={3} />,
      body: (
        <p>
          Your picks stay on the page until you close this browser tab. After your first pick, turn on{" "}
          <b>Hide teams with repeats</b> in the team ideas to avoid using someone twice. When both halves of a floor, or all
          three battlefields, have a team, press <b>Save as a lineup</b> to keep them in My teams.
        </p>
      ),
    },
    {
      title: "Reset times and fresh data",
      art: <PageGuideArt page="endgame" step={4} />,
      body: (
        <p>
          New rotations show up on your game server&apos;s time if your wish history says which server you&apos;re on. If not,
          the page goes by your device&apos;s clock. After you level up characters, upload a new export to see who is ready
          now.
        </p>
      ),
    },
  ];
}

/**
 * Quiet outline "Guide" button (44×44 icon-only `?` on phones, `? Guide` from
 * `sm` up) plus the page guide dialog (Phase 13 Step 8, picks 1A + 2A): three steps, or
 * five on My teams and Endgame (version 1.9.1).
 * Never auto-opens; focus returns to the button on close.
 */
export default function PageGuide({
  page,
  state,
  canPoint = true,
}: {
  page: GuidePageId;
  state: GuidePageState;
  canPoint?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  return (
    <>
      <Button
        ref={buttonRef}
        type="button"
        variant="outline"
        size="sm"
        aria-haspopup="dialog"
        aria-label={`Guide: ${PAGE_NAMES[page]}`}
        onClick={() => setOpen(true)}
        className="min-h-11 min-w-11 px-0 sm:min-h-9 sm:min-w-0 sm:px-3"
      >
        <HelpCircle className="h-4 w-4 text-gold sm:mr-1.5" aria-hidden="true" />
        <span className="max-sm:hidden">Guide</span>
      </Button>
      <SteppedGuideDialog
        open={open}
        onOpenChange={setOpen}
        onCloseFocus={() => buttonRef.current?.focus()}
        canPoint={canPoint}
        steps={buildSteps(page, state)}
      />
    </>
  );
}
