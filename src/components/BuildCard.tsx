"use client";

import BuildCardFace, { type BuildCardProps } from "@/components/BuildCardFace";
import BuildCardSaveDialog from "@/components/BuildCardSaveDialog";

/**
 * A whole build on one card (option C from `.mockups/build-card.html`): the
 * character, then the weapon, set bonuses and the stats the pieces add up to,
 * then all five pieces. It's the overview's "Featured" card, the character
 * page's "Build card" dialog and the home page's sample. On screen it has
 * three columns from the `xl` breakpoint and is stacked below it.
 *
 * Save as image opens `BuildCardSaveDialog` (Phase 9 step 7): the same card as
 * the "Full" picture, or one of four fixed shapes whose parts can be arranged.
 */
export default function BuildCard(props: BuildCardProps) {
  return <BuildCardFace {...props} saveButton={<BuildCardSaveDialog {...props} />} />;
}
