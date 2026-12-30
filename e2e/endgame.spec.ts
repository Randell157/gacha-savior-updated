import { expect, test, type Locator } from "@playwright/test";
import { createUser, logIn, uploadSample } from "./helpers";

// The Endgame tab (Phase 11 step 5; Stygian Onslaught added in Phase 13 step 6).
// The page shows the cycle and seasons that cover today, so each test fixes the
// page's clock inside the first files (Abyss 2026-12-16 to 2027-01-16, Theater
// season 30 2026-12-01 to 2027-01-01, Stygian season 14 2026-12-23 to 2027-01-26).
// The counts are the Inventory Kamera sample's, worked out with the helpers in
// `src/lib/genshin/endgame.ts` (the Traveler, with no element picked, is left out).
const COVERED = new Date("2026-12-27T12:00:00Z");

test.describe("signed out", () => {
  test("the Abyss and Theater facts show with the log-in banner, and the switch is remembered", async ({ page }) => {
    await page.clock.setFixedTime(COVERED);
    await page.goto("/genshin/endgame");
    await expect(page.getByRole("heading", { name: "Endgame modes", level: 1 })).toBeVisible();
    await expect(page.getByText("You're not logged in.")).toBeVisible();

    const main = page.locator("main");
    await expect(main.getByRole("heading", { name: "Spiral Abyss", level: 2 })).toBeVisible();
    await expect(main.getByText("Dec 16, 2026 to Jan 15, 2027")).toBeVisible();
    await expect(main.getByRole("heading", { name: "Floor 11", level: 2 })).toBeVisible();
    await expect(main.getByRole("heading", { name: "Floor 12", level: 2 })).toBeVisible();
    // Floor 11's halves share a disorder and elements, so one card; Floor 12 has two.
    await expect(main.getByRole("heading", { name: "Both halves" })).toHaveCount(1);
    await expect(main.getByRole("heading", { name: "First half", level: 3 })).toHaveCount(1);
    await expect(main.getByRole("heading", { name: "Your characters" })).toHaveCount(0);

    const show = page.getByRole("group", { name: "Show" });
    await show.getByRole("button", { name: "Imaginarium Theater" }).click();
    await expect(main.getByRole("heading", { name: "Imaginarium Theater · Season 30" })).toBeVisible();
    await expect(main.getByText("Dec 1, 2026 to Dec 31, 2026")).toBeVisible();
    await expect(main.getByText("Imaginarium Theater limits which characters you can use in each act, so this view shows your cast instead of preset teams.")).toBeVisible();
    await expect(main.getByRole("table", { name: "Characters each mode needs" }).getByRole("row")).toHaveCount(6);
    await expect(main.getByRole("heading", { name: "Your cast" })).toHaveCount(0);

    await page.reload();
    await expect(show.getByRole("button", { name: "Imaginarium Theater" })).toHaveAttribute("aria-pressed", "true");

    await show.getByRole("button", { name: "Stygian Onslaught" }).click();
    await expect(main.getByRole("heading", { name: "Stygian Onslaught · Season 14: Frostblade Clash" })).toBeVisible();
    await expect(main.getByText("Dec 23, 2026 to Jan 26, 2027")).toBeVisible();
    await expect(main.getByRole("heading", { name: "Chimeric Shellspinner", level: 3 })).toBeVisible();
    await expect(main.getByRole("heading", { name: "Guardian Blade of Drifting Snow", level: 3 })).toBeVisible();
    await expect(main.getByRole("heading", { name: "Battle-Hardened Glacial Wolf", level: 3 })).toBeVisible();
    await expect(main.getByRole("heading", { name: "Your characters" })).toHaveCount(0);
    const mechToggle = main.locator("#battlefield-1").getByRole("button", { name: "Show boss mechanics" });
    await mechToggle.click();
    await expect(main.locator("#battlefield-1").getByRole("button", { name: "Hide boss mechanics" })).toHaveAttribute("aria-expanded", "true");
    await expect(main.locator("#battlefield-1").getByRole("heading", { name: "Menacing", level: 4 })).toBeVisible();
  });

  test("with no file covering today, each view says so instead of showing the last one", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2031-06-01T12:00:00Z"));
    await page.goto("/genshin/endgame");
    const main = page.locator("main");
    await expect(main.getByText("We haven't added the current Spiral Abyss cycle yet.")).toBeVisible();
    await expect(main.getByText(/The last one ran Dec 16, 2026 to Jan 15, 2027\./)).toBeVisible();
    await expect(main.getByRole("heading", { name: "Floor 11" })).toHaveCount(0);
    await page.getByRole("group", { name: "Show" }).getByRole("button", { name: "Imaginarium Theater" }).click();
    await expect(main.getByText("We haven't added the current Imaginarium Theater season yet.")).toBeVisible();
    await expect(main.getByText(/The last one ran Dec 1, 2026 to Dec 31, 2026\./)).toBeVisible();
    await page.getByRole("group", { name: "Show" }).getByRole("button", { name: "Stygian Onslaught" }).click();
    await expect(main.getByText("We haven't added the current Stygian Onslaught season yet.")).toBeVisible();
    await expect(main.getByText(/The last one ran Dec 23, 2026 to Jan 26, 2027\./)).toBeVisible();
  });
});

test.describe("signed in", () => {
  test("with no upload, the facts show and a box points to the overview", async ({ page }) => {
    await logIn(page, await createUser("endgame-empty"));
    await page.clock.setFixedTime(COVERED);
    await page.goto("/genshin/endgame");
    await expect(page.getByText("Upload your export on the Genshin overview to see which of your characters are ready.")).toBeVisible();
    await expect(page.locator("main").getByRole("heading", { name: "Floor 12", level: 2 })).toBeVisible();
    await page.locator("main").getByRole("link", { name: "Go to the Genshin overview" }).click();
    await expect(page).toHaveURL(/\/genshin$/);
  });

  test("the sample account's ready characters line up against each floor and mode", async ({ page }) => {
    await logIn(page, await createUser("endgame"));
    await uploadSample(page);
    await page.clock.setFixedTime(COVERED);
    await page.goto("/genshin/endgame");
    const main = page.locator("main");

    // Abyss: both floors have 8 ready, from 19 (Floor 11, Electro and Geo) and 39 (Floor 12).
    await expect(main.getByText("Ready means level 80 or higher; talents and artifacts aren't checked.")).toBeVisible();
    const floor11 = main.locator("#floor-11");
    const floor12 = main.locator("#floor-12");
    await expect(floor11).toContainText("8 ready for the two teams, with 19 to choose from");
    await expect(floor12).toContainText("8 ready for the two teams, with 39 to choose from");
    await expect(floor11.getByText("Both halves share this disorder, so pick 8 different characters: 4 for each team.")).toBeVisible();
    // Those under level 80 are behind a link, and show when it's opened.
    const more = floor11.getByRole("button", { name: /^Show the \d+ under level 80$/ }).first();
    await more.click();
    await expect(floor11.getByRole("button", { name: /^Hide the \d+ under level 80$/ }).first()).toHaveAttribute("aria-expanded", "true");
    await expect(floor11.getByText(/, under level 80/).first()).toBeAttached();

    // The summary gives each floor's count; Floor 11's halves share their elements.
    await expect(main.getByText("19 ready for both halves")).toBeVisible();

    // Theater: 31 count at level 70, so every mode is covered: one line instead of a "You" column.
    await page.getByRole("group", { name: "Show" }).getByRole("button", { name: "Imaginarium Theater" }).click();
    const modes = main.getByRole("table", { name: "Characters each mode needs" });
    await expect(modes.getByRole("columnheader", { name: "You" })).toHaveCount(0);
    await expect(main.getByText("Every mode covered")).toBeVisible();
    await expect(main.getByText(/with 31 of your cast at level 70 or higher/)).toBeVisible();
    await expect(main.getByText("31 ready", { exact: true })).toBeVisible();
    await expect(main.getByRole("heading", { name: "Your cast", level: 2 })).toBeVisible();

    // Stygian Onslaught: sample has 12 ready across the 3 battlefields.
    await page.getByRole("group", { name: "Show" }).getByRole("button", { name: "Stygian Onslaught" }).click();
    await expect(main.getByText("Three teams of 4, no repeats")).toBeVisible();
    await expect(main.getByText(/^✓ 12 ready$/)).toBeVisible();
    await expect(main.getByRole("heading", { name: "Battlefields", level: 2 })).toBeVisible();
    await expect(main.locator("#battlefield-1")).toBeVisible();
    await expect(main.getByText("Select a character to see KQM team ideas built from characters you own.")).toBeVisible();
  });

  test("Abyss and Stygian KQM team suggestions, flex swaps, Escape, Floor 11 move-on-conflict, and saving to My teams", async ({ page, context }) => {
    await logIn(page, await createUser("endgame-suggest"));
    await uploadSample(page);
    await page.clock.setFixedTime(COVERED);
    await page.goto("/genshin/endgame");
    const main = page.locator("main");

    // Floor 12 click opens KQM team ideas dialog (owned only)
    const floor12 = main.locator("#floor-12");
    await floor12.getByRole("button", { name: /^Team ideas for Skirk/ }).first().click();
    const skirkDialog = page.getByRole("dialog", { name: "Team ideas for Skirk" });
    await expect(skirkDialog).toBeVisible();
    await expect(skirkDialog.getByText(/We picked these by hand from KeqingMains/)).toBeVisible();

    // Opening a flex swap popover and pressing Escape closes only the popover, not the dialog
    const swapBtn = skirkDialog.getByRole("button", { name: /^Swap / }).first();
    await expect(swapBtn).toBeVisible();
    await swapBtn.click();
    await expect(page.getByRole("listbox")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("listbox")).toHaveCount(0);
    await expect(skirkDialog).toBeVisible();

    // Pick team and save to My teams, then verify picked strip and full-opacity Saved state
    await skirkDialog.getByRole("button", { name: /^Pick for / }).first().click();
    const saveBtn = skirkDialog.getByRole("button", { name: "Save to My teams" }).first();
    await expect(saveBtn).toBeVisible();
    await saveBtn.click();
    await expect(skirkDialog.getByText("Saved to My teams").first()).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(skirkDialog).toHaveCount(0);
    await expect(floor12.getByRole("button", { name: "Clear Second half pick" })).toBeVisible();

    // Floor 11 merged halves show both pick toggles and move the pick when clicking the other half
    const floor11 = main.locator("#floor-11");
    await floor11.getByRole("button", { name: /^Team ideas for Navia/ }).first().click();
    const naviaDialog = page.getByRole("dialog", { name: "Team ideas for Navia" });
    await expect(naviaDialog).toBeVisible();
    await naviaDialog.getByRole("button", { name: "Pick First half" }).first().click();
    await expect(naviaDialog.getByRole("button", { name: "✓ First half" }).first()).toHaveAttribute("aria-pressed", "true");
    await naviaDialog.getByRole("button", { name: "Pick Second half" }).first().click();
    await expect(naviaDialog.getByRole("button", { name: "✓ Second half" }).first()).toHaveAttribute("aria-pressed", "true");
    await expect(naviaDialog.getByRole("button", { name: "Pick First half" }).first()).toHaveAttribute("aria-pressed", "false");
    await page.keyboard.press("Escape");
    await expect(naviaDialog).toHaveCount(0);

    // Offline keeps suggestions readable while locking Save to My teams
    await context.setOffline(true);
    await expect(page.locator("[data-offline-banner]")).toBeVisible();
    await floor12.getByRole("button", { name: /^Team ideas for Skirk/ }).first().click();
    await expect(skirkDialog).toBeVisible();
    await expect(skirkDialog.getByText("You're offline. Saving to My teams needs a connection.")).toBeVisible();
  });

  test("picked teams save as one lineup, on both floors and in Stygian Onslaught", async ({ page }) => {
    await logIn(page, await createUser("endgame-lineup"));
    await uploadSample(page);
    await page.clock.setFixedTime(COVERED);
    await page.goto("/genshin/endgame");
    const main = page.locator("main");
    const dialog = page.getByRole("dialog");

    /** Opens a character's team ideas and picks the first team with this button. */
    const pick = async (area: Locator, character: string, button: string | RegExp) => {
      await area.getByRole("button", { name: new RegExp(`^Team ideas for ${character}`) }).first().click();
      await dialog.getByRole("button", { name: button }).first().click();
      await page.keyboard.press("Escape");
      await expect(dialog).toHaveCount(0);
    };

    // Floor 11: identical halves in one card. Nothing before a first pick, then a hint, then the button.
    const floor11 = main.locator("#floor-11");
    const bar11 = floor11.getByRole("group", { name: "Floor 11 lineup" });
    await expect(floor11.getByText(/as a lineup/)).toHaveCount(0);
    await pick(floor11, "Navia", "Pick First half");
    await expect(floor11.getByText("Pick a team for the second half to save both as a lineup.")).toBeVisible();
    await pick(floor11, "Raiden Shogun", "Pick Second half");
    await expect(main.getByText("Both teams picked. You can save them as a lineup below.")).toBeVisible();
    await expect(bar11.getByText(/^Name: Floor 11, [A-Z][a-z]{2} \d+\. You can rename it in My teams\.$/)).toBeVisible();
    await expect(bar11.getByText(/Also saves both teams to My teams\./)).toBeVisible();
    await bar11.getByRole("button", { name: "Save as a lineup" }).click();
    await expect(bar11.getByText("Saved as a lineup")).toBeVisible();
    await expect(floor11.getByText("Saved to My teams")).toHaveCount(2);

    // The picks and the saved lineup are still known after a reload, so it can't be saved twice.
    await page.reload();
    await expect(bar11.getByText("Saved as a lineup")).toBeVisible();
    await expect(bar11.getByRole("button", { name: "Save as a lineup" })).toHaveCount(0);

    // Stygian Onslaught names every empty battlefield, and needs all three.
    await main.getByRole("button", { name: "Stygian Onslaught" }).click();
    const boss = (n: number) => main.locator(`#battlefield-${n}`);
    await pick(boss(1), "Skirk", "Pick for Battlefield 1");
    await expect(main.getByText("Pick teams for Battlefields 2 and 3 to save all three as a lineup.")).toBeVisible();
    await pick(boss(3), "Xiao", "Pick for Battlefield 3");
    await expect(main.getByText("Pick a team for Battlefield 2 to save all three as a lineup.")).toBeVisible();
    await pick(boss(2), "Raiden Shogun", "Pick for Battlefield 2");
    const stygianBar = main.getByRole("group", { name: "Stygian Onslaught lineup" });
    await stygianBar.getByRole("button", { name: "Save as a lineup" }).click();
    await expect(stygianBar.getByText("Saved as a lineup")).toBeVisible();

    // My teams opens on Lineups, with both teams in it.
    await main.getByRole("button", { name: "Spiral Abyss" }).click();
    await bar11.getByRole("link", { name: "Open in My teams" }).click();
    await expect(page).toHaveURL(/\/genshin\/teams$/);
    await expect(page.getByRole("button", { name: "Lineups" })).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("heading", { name: /^Floor 11, / })).toBeVisible();
    await expect(page.getByRole("heading", { name: /^Stygian Onslaught, / })).toBeVisible();
    await expect(page.getByText("2 of 10 lineups")).toBeVisible();
  });
});
