// Fallback drawings for the page guides (`.mockups/page-guides.html`, `.mockups/guides-1.9.1.html`):
// theme colors only, 13 px text in a 320 px viewBox, matching QuickGuideArt.

import { ArrowLeftRight } from "lucide-react";
import { GuideArrow, GuideDrawing } from "@/components/QuickGuideArt";

export type GuidePageId = "wishes" | "planner" | "artifacts" | "endgame" | "teams";

const BOX = "fill-card stroke-line";
const DASH = "fill-card stroke-input";
const PRI = "fill-primary";
const PRI_T = "fill-primary-foreground";
const DIM = "fill-muted-foreground";
const GOLD = "fill-gold";

export default function PageGuideArt({ page, step }: { page: GuidePageId; step: number }) {
  if (page === "wishes") {
    if (step === 0) {
      return (
        <GuideDrawing
          width={320}
          height={66}
          label="Export from paimon.moe or a UIGF tool, then drop or import the file on Wishes"
        >
          <rect className={BOX} x="1" y="6" width="104" height="54" />
          <text x="53" y="29" textAnchor="middle">paimon.moe</text>
          <text x="53" y="47" textAnchor="middle" className={DIM}>or UIGF</text>
          <path className={BOX} d="M132 6h42l14 14v40h-56z" />
          <text x="160" y="34" textAnchor="middle">.xlsx</text>
          <text x="160" y="50" textAnchor="middle" className={DIM}>.json</text>
          <rect className={DASH} strokeDasharray="4 3" x="216" y="6" width="102" height="54" />
          <text x="267" y="29" textAnchor="middle">Wishes</text>
          <text x="267" y="47" textAnchor="middle" className={DIM}>import</text>
          <GuideArrow from={[109, 33]} to={[128, 33]} />
          <GuideArrow from={[192, 33]} to={[212, 33]} />
        </GuideDrawing>
      );
    }
    if (step === 1) {
      return (
        <GuideDrawing
          width={320}
          height={64}
          label="History, Banners and Pull savings switcher, plus the Year in review button above the views"
        >
          <rect className={BOX} x="6" y="6" width="308" height="34" />
          <rect className={PRI} x="10" y="10" width="90" height="26" rx="2" />
          <text x="55" y="28" textAnchor="middle" className={PRI_T}>History</text>
          <text x="152" y="28" textAnchor="middle" className={DIM}>Banners</text>
          <text x="254" y="28" textAnchor="middle" className={DIM}>Pull savings</text>
          <text x="160" y="57" textAnchor="middle" className={DIM}>Plus Year in review above the views</text>
        </GuideDrawing>
      );
    }
    return (
      <GuideDrawing
        width={320}
        height={68}
        label="Import a newer export adds only new wishes, and Download saves a UIGF backup"
      >
        <rect className={BOX} x="4" y="6" width="150" height="56" />
        <text x="79" y="29" textAnchor="middle">Import newer</text>
        <text x="79" y="48" textAnchor="middle" className={DIM}>only new wishes</text>
        <rect className={BOX} x="166" y="6" width="150" height="56" />
        <text x="241" y="29" textAnchor="middle">Download</text>
        <text x="241" y="48" textAnchor="middle" className={DIM}>UIGF .json backup</text>
      </GuideDrawing>
    );
  }

  if (page === "planner") {
    if (step === 0) {
      return (
        <GuideDrawing width={320} height={58} label="Add a character or Add a weapon buttons">
          <rect className={PRI} x="10" y="10" width="144" height="38" rx="3" />
          <text x="82" y="34" textAnchor="middle" className={PRI_T}>+ Add a character</text>
          <rect className={BOX} x="166" y="10" width="144" height="38" rx="3" />
          <text x="238" y="34" textAnchor="middle">+ Add a weapon</text>
        </GuideDrawing>
      );
    }
    if (step === 1) {
      return (
        <GuideDrawing width={320} height={66} label="Everything still needed list beside Farming today">
          <rect className={BOX} x="4" y="6" width="194" height="54" />
          <text x="16" y="28">Everything still needed</text>
          <text x="16" y="47" className={DIM}>Owned · Craft · Short</text>
          <rect className={BOX} x="210" y="6" width="106" height="54" />
          <text x="263" y="28" textAnchor="middle">Farming</text>
          <text x="263" y="47" textAnchor="middle" className={GOLD}>today</text>
        </GuideDrawing>
      );
    }
    return (
      <GuideDrawing width={320} height={66} label="A plan card with an on and off switch, Edit and Remove">
        <rect className={BOX} x="4" y="6" width="312" height="54" />
        <text x="16" y="28">Furina · Lv 80 → 90</text>
        <rect className={PRI} x="16" y="36" width="32" height="16" rx="8" />
        <circle cx="39" cy="44" r="5" className="fill-card" />
        <rect className={BOX} x="174" y="20" width="56" height="26" rx="2" />
        <text x="202" y="38" textAnchor="middle">Edit</text>
        <rect className={BOX} x="238" y="20" width="68" height="26" rx="2" />
        <text x="272" y="38" textAnchor="middle" className={DIM}>Remove</text>
      </GuideDrawing>
    );
  }

  if (page === "artifacts") {
    if (step === 0) {
      return (
        <GuideDrawing width={320} height={56} label="Equipped, All, Unequipped and Cleanup switcher">
          <rect className={BOX} x="4" y="10" width="312" height="36" />
          <rect className={PRI} x="8" y="14" width="76" height="28" rx="2" />
          <text x="46" y="33" textAnchor="middle" className={PRI_T}>Equipped</text>
          <text x="112" y="33" textAnchor="middle" className={DIM}>All</text>
          <text x="178" y="33" textAnchor="middle" className={DIM}>Unequipped</text>
          <text x="268" y="33" textAnchor="middle" className={DIM}>Cleanup</text>
        </GuideDrawing>
      );
    }
    if (step === 1) {
      return (
        <GuideDrawing
          width={320}
          height={66}
          label="Crit Value formula: (2 times CRIT Rate) plus CRIT DMG from substats equals Crit Value"
        >
          <rect className={BOX} x="4" y="6" width="184" height="54" />
          <text x="96" y="28" textAnchor="middle">(2 × CRate) + CDMG</text>
          <text x="96" y="47" textAnchor="middle" className={DIM}>Substats only</text>
          <text x="198" y="38" textAnchor="middle" className={GOLD}>=</text>
          <rect className={BOX} x="208" y="10" width="108" height="46" />
          <text x="262" y="30" textAnchor="middle" className={GOLD}>38.4 CV</text>
          <text x="262" y="47" textAnchor="middle" className={DIM}>Great</text>
        </GuideDrawing>
      );
    }
    return (
      <GuideDrawing
        width={320}
        height={66}
        label="Cleanup checks unlocked pieces and skips anything marked Keep"
      >
        <rect className={BOX} x="4" y="6" width="186" height="54" />
        <text x="16" y="28">Beaten · Weak +0 · 4★</text>
        <text x="16" y="47" className={DIM}>Unlocked only</text>
        <rect className={BOX} x="204" y="10" width="112" height="46" />
        <text x="260" y="30" textAnchor="middle">Keep mark</text>
        <text x="260" y="47" textAnchor="middle" className={DIM}>hides from list</text>
      </GuideDrawing>
    );
  }

  if (page === "teams") {
    if (step === 0) {
      return (
        <GuideDrawing width={320} height={64} label="New team button beside four character slots">
          <rect className={PRI} x="6" y="14" width="96" height="36" rx="3" />
          <text x="54" y="37" textAnchor="middle" className={PRI_T}>+ New team</text>
          <GuideArrow from={[106, 32]} to={[124, 32]} />
          <rect className={BOX} x="130" y="10" width="40" height="44" />
          <rect className={BOX} x="176" y="10" width="40" height="44" />
          <rect className={BOX} x="222" y="10" width="40" height="44" />
          <rect className={DASH} strokeDasharray="4 3" x="268" y="10" width="40" height="44" />
          <text x="150" y="37" textAnchor="middle" className={GOLD}>1</text>
          <text x="196" y="37" textAnchor="middle" className={GOLD}>2</text>
          <text x="242" y="37" textAnchor="middle" className={GOLD}>3</text>
          <text x="288" y="37" textAnchor="middle" className={DIM}>4</text>
        </GuideDrawing>
      );
    }
    if (step === 1) {
      return (
        <GuideDrawing
          width={320}
          height={66}
          label="Suggest a team button leading to KQM team ideas from characters you own"
        >
          <rect className={BOX} x="4" y="15" width="122" height="36" />
          <text x="65" y="38" textAnchor="middle">Suggest a team</text>
          <GuideArrow from={[130, 33]} to={[148, 33]} />
          <rect className={BOX} x="154" y="6" width="162" height="54" />
          <text x="235" y="28" textAnchor="middle" className={GOLD}>KQM team ideas</text>
          <text x="235" y="47" textAnchor="middle" className={DIM}>Characters you own</text>
        </GuideDrawing>
      );
    }
    if (step === 2) {
      return (
        <GuideDrawing
          width={320}
          height={66}
          label="A swappable slot leading to the guide's options, or any character you own as Your pick"
        >
          <rect className={BOX} x="4" y="6" width="92" height="54" />
          <text x="50" y="28" textAnchor="middle">Cryo</text>
          <ArrowLeftRight x="32" y="36" width="13" height="13" className="fill-none text-gold" />
          <text x="58" y="47" textAnchor="middle" className={GOLD}>5</text>
          <GuideArrow from={[100, 33]} to={[118, 33]} />
          <rect className={BOX} x="124" y="6" width="88" height="54" />
          <text x="168" y="28" textAnchor="middle">Guide</text>
          <text x="168" y="47" textAnchor="middle" className={DIM}>options</text>
          <rect className={DASH} strokeDasharray="4 3" x="220" y="6" width="96" height="54" />
          <text x="268" y="28" textAnchor="middle">Anyone</text>
          <text x="268" y="47" textAnchor="middle" className={GOLD}>Your pick</text>
        </GuideDrawing>
      );
    }
    if (step === 3) {
      return (
        <GuideDrawing width={320} height={66} label="Teams and Lineups switcher above Abyss 2-team and Stygian 3-team lineups">
          <rect className={BOX} x="60" y="4" width="200" height="28" />
          <text x="112" y="23" textAnchor="middle" className={DIM}>Teams</text>
          <rect className={PRI} x="160" y="7" width="96" height="22" rx="2" />
          <text x="208" y="22" textAnchor="middle" className={PRI_T}>Lineups</text>
          <rect className={BOX} x="6" y="38" width="146" height="24" />
          <text x="79" y="54" textAnchor="middle">Abyss · 2 teams</text>
          <rect className={BOX} x="164" y="38" width="150" height="24" />
          <text x="239" y="54" textAnchor="middle">Stygian · 3 teams</text>
        </GuideDrawing>
      );
    }
    return (
      <GuideDrawing width={320} height={66} label="Lineup checks for repeated characters and gear or level gaps">
        <rect className={BOX} x="4" y="6" width="150" height="54" />
        <text x="79" y="28" textAnchor="middle" className={GOLD}>2× Repeats</text>
        <text x="79" y="47" textAnchor="middle" className={DIM}>Traveler once</text>
        <rect className={BOX} x="166" y="6" width="150" height="54" />
        <text x="241" y="28" textAnchor="middle" className={GOLD}>! Gear checks</text>
        <text x="241" y="47" textAnchor="middle" className={DIM}>Lv. · weapon · artifacts</text>
      </GuideDrawing>
    );
  }

  // Endgame
  if (step === 0) {
    return (
      <GuideDrawing width={320} height={56} label="Spiral Abyss, Imaginarium Theater and Stygian Onslaught switcher">
        <rect className={BOX} x="4" y="10" width="312" height="36" />
        <rect className={PRI} x="8" y="14" width="96" height="28" rx="2" />
        <text x="56" y="33" textAnchor="middle" className={PRI_T}>Spiral Abyss</text>
        <text x="158" y="33" textAnchor="middle" className={DIM}>Theater</text>
        <text x="260" y="33" textAnchor="middle" className={DIM}>Stygian</text>
      </GuideDrawing>
    );
  }
  if (step === 1) {
    return (
      <GuideDrawing
        width={320}
        height={66}
        label="Your roster's levels and elements checked against mode requirements"
      >
        <rect className={BOX} x="4" y="6" width="126" height="54" />
        <text x="67" y="28" textAnchor="middle">Your roster</text>
        <text x="67" y="47" textAnchor="middle" className={DIM}>Lv &amp; elements</text>
        <rect className={BOX} x="164" y="6" width="152" height="54" />
        <text x="240" y="28" textAnchor="middle">Ready: 18 / 22</text>
        <text x="240" y="47" textAnchor="middle" className={DIM}>4 more Lv 70</text>
        <GuideArrow from={[134, 33]} to={[160, 33]} />
      </GuideDrawing>
    );
  }
  if (step === 2) {
    return (
      <GuideDrawing width={320} height={66} label="A character you own leading to KQM team ideas you can pick for a half">
        <rect className={BOX} x="4" y="6" width="104" height="54" />
        <text x="56" y="28" textAnchor="middle">A character</text>
        <text x="56" y="47" textAnchor="middle" className={DIM}>you own</text>
        <GuideArrow from={[112, 33]} to={[130, 33]} />
        <rect className={BOX} x="136" y="6" width="180" height="54" />
        <text x="226" y="28" textAnchor="middle" className={GOLD}>KQM team ideas</text>
        <text x="226" y="47" textAnchor="middle" className={DIM}>Pick for First half</text>
      </GuideDrawing>
    );
  }
  if (step === 3) {
    return (
      <GuideDrawing width={320} height={66} label="Picked first and second halves leading to Save as a lineup">
        <rect className={BOX} x="4" y="4" width="140" height="26" />
        <text x="74" y="22" textAnchor="middle">First half ✓</text>
        <rect className={BOX} x="4" y="36" width="140" height="26" />
        <text x="74" y="54" textAnchor="middle">Second half ✓</text>
        <GuideArrow from={[150, 33]} to={[170, 33]} />
        <rect className={PRI} x="176" y="15" width="140" height="36" rx="3" />
        <text x="246" y="38" textAnchor="middle" className={PRI_T}>Save as a lineup</text>
      </GuideDrawing>
    );
  }
  return (
    <GuideDrawing
      width={320}
      height={66}
      label="Server clock from your wish UID, and re-uploading refreshes readiness"
    >
      <rect className={BOX} x="4" y="6" width="150" height="54" />
      <text x="79" y="28" textAnchor="middle">Server clock</text>
      <text x="79" y="47" textAnchor="middle" className={DIM}>from wish UID</text>
      <rect className={BOX} x="166" y="6" width="150" height="54" />
      <text x="241" y="28" textAnchor="middle">New export</text>
      <text x="241" y="47" textAnchor="middle" className={DIM}>updates ready list</text>
    </GuideDrawing>
  );
}
