import { expect, test } from "@playwright/test";
import { createUser, firestoreAs, idTokenFor, logIn, OLDER_EXPORT, uploadSample, uploadText, WISH_FILE, wishInput } from "./helpers";

test("the timeline seeds a point for an older upload, adds one per upload and goes with Delete upload", async ({ page }) => {
  const user = await createUser("timeline");
  const token = await idTokenFor(user);
  const timelineDoc = `users/${user.uid}/games/genshin/timeline/points`;
  await logIn(page, user, "username");
  await uploadSample(page);

  // Make it look like an upload from before 1.4: no timeline yet.
  expect((await firestoreAs(token, timelineDoc, "DELETE")).ok).toBe(true);
  await page.goto("/genshin/timeline");
  await expect(page.getByRole("heading", { name: "Timeline", level: 1 })).toBeVisible();
  const table = page.getByRole("region", { name: "Every upload" });
  await expect(table.getByRole("row")).toHaveCount(2);
  await expect(table).toContainText("from before 1.4");
  await expect(page.getByText(/Your timeline starts with your upload of/)).toBeVisible();
  await expect(page.getByText("Add your wish history on the")).toBeVisible();
  const seeded = await (await firestoreAs(token, timelineDoc)).json();
  expect(seeded.fields.points.arrayValue.values).toHaveLength(1);

  // A second upload adds a point; the tiles show the change since the first.
  await page.goto("/genshin");
  await page.getByLabel("Upload a GOOD export (.json)").setInputFiles(OLDER_EXPORT);
  await expect(page.getByRole("alert").filter({ hasText: "Saved" })).toContainText("73 characters");
  await page.goto("/genshin/timeline");
  const tiles = page.getByRole("group", { name: "Number to show" });
  const characters = tiles.getByRole("button", { name: /^Characters/ });
  await expect(characters).toHaveAttribute("aria-pressed", "true");
  await expect(characters).toContainText("73");
  await expect(characters).toContainText(/−18 since/);
  await expect(table.getByRole("row")).toHaveCount(3);

  // Picking a tile charts that number; each upload's point says it in words.
  await tiles.getByRole("button", { name: /^Weapons/ }).click();
  await expect(tiles.getByRole("button", { name: /^Weapons/ })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("img", { name: /: 237\. −99 since/ })).toHaveCount(1);

  // Delete upload says it takes the timeline, and does.
  await page.goto("/profile");
  await page.getByRole("button", { name: "Delete upload" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("and your timeline (2 uploads since");
  await dialog.getByRole("button", { name: "Delete upload" }).click();
  await expect(page.getByText("Your upload was deleted.")).toBeVisible();
  expect((await firestoreAs(token, timelineDoc)).status).toBe(404);
});

test("Your account dates what each upload adds, then wishes and Irminsul's order date the rest", async ({ page }) => {
  const user = await createUser("history");
  await logIn(page, user);
  // The older Kamera sample, then the Irminsul one with more characters: the second marks what's new.
  await page.goto("/genshin");
  await page.getByLabel("Upload a GOOD export (.json)").setInputFiles(OLDER_EXPORT);
  await expect(page.getByRole("alert").filter({ hasText: "Saved" })).toContainText("73 characters");
  await uploadSample(page);

  await page.goto("/genshin/timeline");
  await page.getByRole("button", { name: "Your account" }).click();
  await expect(page.getByRole("button", { name: "Your account" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("Import your wish history to see when you got each character.")).toBeVisible();
  await expect(page.getByText(/first seen in your \w+ \d+ upload/).first()).toBeVisible();
  await expect(page.getByRole("heading", { name: /^No date \(\d+\)$/ })).toBeVisible();

  // The view is remembered for the tab.
  await page.reload();
  await expect(page.getByRole("button", { name: "Your account" })).toHaveAttribute("aria-pressed", "true");

  // With a wish history, wishes date characters and the Irminsul order places the rest.
  await page.goto("/genshin/wishes");
  await wishInput(page).setInputFiles(WISH_FILE("wishes-older.json"));
  await expect(page.getByRole("alert").filter({ hasText: "Import complete" })).toContainText("1,253 wishes added");
  await page.goto("/genshin/timeline");
  await expect(page.getByText("Import your wish history to see when you got each character.")).toHaveCount(0);
  await expect(page.getByText(/· Character Event wish$/).first()).toBeVisible();
  await page.getByRole("button", { name: /^Show all \d+$/ }).first().click();
  await expect(page.getByText("placed by your upload order").first()).toBeVisible();
  await expect(page.getByText(/^Dates come from your wish history \(/)).toContainText("your Irminsul upload's order");

  // The chips narrow the list to weapons.
  await page.getByRole("group", { name: "Show" }).getByRole("button", { name: "Weapons", exact: true }).click();
  await expect(page.getByText(/★ character ·/)).toHaveCount(0);

  // The grid shows the same entries as portraits, and is remembered.
  const layout = page.getByRole("group", { name: "Layout" });
  await layout.getByRole("button", { name: "Grid" }).click();
  await expect(layout.getByRole("button", { name: "Grid" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("listitem").filter({ hasText: /★ weapon/ }).first()).toBeVisible();
  await page.reload();
  await expect(page.getByRole("group", { name: "Layout" }).getByRole("button", { name: "Grid" })).toHaveAttribute("aria-pressed", "true");
});

test("owned dates from Inventory Kamera's dates file date characters, make a Day One Player, survive an upload and sort the roster", async ({ page }) => {
  const user = await createUser("owneddates");
  await logIn(page, user);
  await uploadSample(page);
  const seal = page.getByRole("button", { name: "Day One Player" });
  await expect(seal).toHaveCount(0);

  // The dates-only file changes only the dates, and says what it skipped.
  await uploadText(page, JSON.stringify({ Amber: "2020-09-27", Fischl: "2020-10-02", NotACharacter: "2025-01-01" }), "genshinData_obtained_2026_12_02_22_56.json");
  const saved = page.getByRole("alert").filter({ hasText: "Saved" });
  await expect(saved).toContainText("2 owned dates from the Character Archive");
  await expect(saved).toContainText("didn't change");
  await expect(page.getByRole("alert").filter({ hasText: "NotACharacter" })).toBeVisible();

  // Amber on Sep 27, 2020 makes a Day One Player: the seal by the title opens what it means.
  await seal.click();
  await expect(page.getByRole("dialog", { name: "Day One Player" })).toContainText("the day Genshin Impact came out in the Americas");
  await page.keyboard.press("Escape");

  // An upload without dates keeps them.
  await uploadSample(page);

  await page.goto("/genshin/timeline");
  await page.getByRole("button", { name: "Your account" }).click();
  await expect(page.getByText("Dates come from the Character Archive (2 characters)")).toBeVisible();

  await page.goto("/genshin/characters/Amber");
  await expect(page.getByText("Owned since", { exact: true })).toBeVisible();
  await expect(page.getByText("Sep 27, 2020")).toBeVisible();
  await expect(page.getByText("From the Character Archive")).toBeVisible();

  // Dated characters come first in Date owned, newest first: Fischl, then Amber.
  await page.goto("/genshin/characters");
  const tiles = page.locator("main").locator('a[href^="/genshin/characters/"]:not([href="/genshin/characters/collection"]), [title$="(not owned)"]');
  await page.locator("#sort-order").click();
  await page.getByRole("option", { name: "Date owned (newest first)" }).click();
  await expect(tiles.nth(0)).toContainText("Fischl");
  await expect(tiles.nth(0)).toContainText("Oct 2, 2020");
  await expect(tiles.nth(1)).toContainText("Amber");
});
