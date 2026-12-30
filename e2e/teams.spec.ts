import { expect, test } from "@playwright/test";
import { createUser, firestoreAs, logIn, uploadSample } from "./helpers";

// My teams tab (/genshin/teams, Phase 14 Step 4).

test.describe("signed out", () => {
  test("shows the log-in banner, empty box, and PageGuide", async ({ page }) => {
    await page.goto("/genshin/teams");
    await expect(page.getByRole("heading", { name: "My teams", level: 1 })).toBeVisible();
    await expect(page.getByText("You're not logged in.")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Your teams show up here", level: 2 })).toBeVisible();

    await page.getByRole("button", { name: "Guide: My teams" }).click();
    const guide = page.getByRole("dialog");
    await expect(guide).toBeVisible();
    await expect(guide.getByRole("heading", { name: "Build your own teams" })).toBeVisible();
    await expect(guide.getByText(/^Log in and upload an export on the Genshin overview first/)).toBeVisible();
    await guide.getByRole("button", { name: "Next", exact: true }).click();
    await expect(guide.getByRole("heading", { name: "Start from a KQM team" })).toBeVisible();
    await guide.getByRole("button", { name: "Next", exact: true }).click();
    await expect(guide.getByRole("heading", { name: "Swap in your own picks" })).toBeVisible();
    await guide.getByRole("button", { name: "Next", exact: true }).click();
    await expect(guide.getByRole("heading", { name: "Group them into lineups" })).toBeVisible();
    await guide.getByRole("button", { name: "Next", exact: true }).click();
    await expect(guide.getByRole("heading", { name: "Catch repeats and missing gear" })).toBeVisible();
    await guide.getByRole("button", { name: "Done", exact: true }).click();
    await expect(guide).toHaveCount(0);
  });
});

test.describe("signed in", () => {
  test("with no upload, points to the Genshin overview", async ({ page }) => {
    await logIn(page, await createUser("teams-empty"));
    await page.goto("/genshin/teams");
    await expect(page.getByText("Upload your export on the Genshin overview to start building teams.")).toBeVisible();
    await expect(page.getByRole("heading", { name: "No characters yet", level: 2 })).toBeVisible();
    await page.locator("main").getByRole("link", { name: "Go to the Genshin overview" }).click();
    await expect(page).toHaveURL(/\/genshin$/);
  });

  test("creates teams, groups them into a lineup, flags repeats, persists across reload, and clears lineup slot on delete", async ({ page }) => {
    await logIn(page, await createUser("teams-full"));
    await uploadSample(page);
    await page.goto("/genshin/teams");

    const main = page.locator("main");
    await expect(main.getByText("0 of 20 teams")).toBeVisible();
    await expect(main.getByRole("heading", { name: "No teams yet", level: 2 })).toBeVisible();

    // Create Team 1 (partial 2-character team with Bennett)
    const dialog = page.getByRole("dialog");
    const pickSlot = async (slot: number, query: string) => {
      await dialog.getByRole("button", { name: `Choose character for slot ${slot}` }).click();
      const search = page.locator('[data-state="open"] input[aria-label="Search characters"]');
      await expect(search).toBeVisible();
      await search.fill(query);
      await search.press("Enter");
      await expect(search).toHaveCount(0);
    };
    await main.getByRole("button", { name: "New team" }).first().click();
    await dialog.getByLabel("Team name").fill("Alpha Squad");
    await pickSlot(1, "Bennett");
    await pickSlot(2, "Furina");
    await dialog.getByRole("button", { name: "Save team" }).click();
    await expect(dialog).toHaveCount(0);

    await expect(main.getByText("1 of 20 teams")).toBeVisible();
    await expect(main.getByRole("heading", { name: "Alpha Squad", level: 2 })).toBeVisible();
    await expect(main.getByText(/2 of 4 slots filled/)).toBeVisible();

    // Create Team 2 sharing Bennett
    await main.getByRole("button", { name: "New team" }).first().click();
    await dialog.getByLabel("Team name").fill("Beta Squad");
    await pickSlot(1, "Bennett");
    await dialog.getByRole("button", { name: "Save team" }).click();
    await expect(dialog).toHaveCount(0);

    // Switch to Lineups and create an Abyss lineup with both teams
    const show = main.getByRole("group", { name: "Show" });
    await show.getByRole("button", { name: "Lineups" }).click();
    await expect(main.getByText("0 of 10 lineups")).toBeVisible();

    await main.getByRole("button", { name: "New lineup" }).first().click();
    await dialog.getByLabel("Lineup name").fill("Floor 12 Test");
    await dialog.getByLabel("First half").click();
    await page.getByRole("option", { name: "Alpha Squad" }).click();
    await dialog.getByLabel("Second half").click();
    await page.getByRole("option", { name: "Beta Squad" }).click();
    await dialog.getByRole("button", { name: "Save lineup" }).click();
    await expect(dialog).toHaveCount(0);

    // Lineup flags repeated Bennett and incomplete partial teams
    await expect(main.getByRole("heading", { name: "Floor 12 Test", level: 2 })).toBeVisible();
    await expect(main.getByText(/Repeated characters:/)).toBeVisible();
    await expect(main.getByText(/Bennett is on more than one team\./)).toBeVisible();
    await expect(main.getByText(/Fill all 4 slots in every team to check the whole lineup\./)).toBeVisible();

    // Persists after reload
    await page.reload();
    await expect(main.getByRole("heading", { name: "Floor 12 Test", level: 2 })).toBeVisible();

    // Deleting Beta Squad mentions Floor 12 Test and leaves an empty slot there
    await show.getByRole("button", { name: "Teams" }).click();
    await main.getByRole("button", { name: "Delete Beta Squad" }).click();
    await expect(dialog.getByText(/leaves an empty slot in Floor 12 Test/)).toBeVisible();
    await dialog.getByRole("button", { name: "Delete team" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(main.getByRole("heading", { name: "Beta Squad" })).toHaveCount(0);

    await show.getByRole("button", { name: "Lineups" }).click();
    await expect(main.getByText("No team picked yet")).toBeVisible();

    // Edit the lineup to Stygian mode and rename it, then delete the lineup
    await main.getByRole("button", { name: "Edit Floor 12 Test" }).click();
    await dialog.getByLabel("Lineup name").fill("Stygian Draft");
    await dialog.getByRole("button", { name: "Stygian Onslaught (3 teams)" }).click();
    await dialog.getByRole("button", { name: "Save lineup" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(main.getByRole("heading", { name: "Stygian Draft", level: 2 })).toBeVisible();
    await expect(main.getByText("Stygian Onslaught · 3 teams")).toBeVisible();

    await main.getByRole("button", { name: "Delete Stygian Draft" }).click();
    await dialog.getByRole("button", { name: "Delete lineup" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(main.getByRole("heading", { name: "No lineups yet", level: 2 })).toBeVisible();

    // Edit remaining team and verify teams survive re-upload
    await show.getByRole("button", { name: "Teams" }).click();
    await main.getByRole("button", { name: "Edit Alpha Squad" }).click();
    await dialog.getByLabel("Team name").fill("Alpha Renamed");
    await dialog.getByRole("button", { name: "Save team" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(main.getByRole("heading", { name: "Alpha Renamed", level: 2 })).toBeVisible();

    await uploadSample(page);
    await page.goto("/genshin/teams");
    await expect(main.getByRole("heading", { name: "Alpha Renamed", level: 2 })).toBeVisible();
  });

  test("offline mode locks edits and shows OfflineNote while keeping Suggest a team openable", async ({ page, context }) => {
    await logIn(page, await createUser("teams-offline"));
    await uploadSample(page);
    await page.goto("/genshin/teams");
    await expect(page.getByRole("heading", { name: "My teams", level: 1 })).toBeVisible();

    await context.setOffline(true);
    await expect(page.locator("[data-offline-banner]")).toBeVisible();
    await expect(page.locator("main").getByText("You're offline. This needs a connection.")).toBeVisible();
    await expect(page.locator("main").getByRole("button", { name: "New team" }).first()).toHaveAttribute("aria-disabled", "true");
    await page.locator("main").getByRole("button", { name: "Suggest a team" }).first().click();
    const dialog = page.getByRole("dialog", { name: "Suggest a team" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText("You're offline. Saving and editing need a connection.")).toBeVisible();
  });

  test("a connection lost mid-save doesn't trap the player, and the team is saved once it's back", async ({ page, context }) => {
    await logIn(page, await createUser("teams-midsave"));
    await uploadSample(page);
    await page.goto("/genshin/teams");
    await page.locator("main").getByRole("button", { name: "New team" }).first().click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Team name").fill("Slow Squad");
    await dialog.getByRole("button", { name: "Choose character for slot 1" }).click();
    const search = page.locator('[data-state="open"] input[aria-label="Search characters"]');
    await search.fill("Bennett");
    await search.press("Enter");
    await expect(search).toHaveCount(0);

    // Hold Firestore's write until the end, so the save stays in progress.
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route(/Firestore\/Write\/channel/, async (route) => {
      await held;
      await route.continue().catch(() => {});
    });
    await dialog.getByRole("button", { name: "Save team" }).click();
    await expect(dialog.getByRole("button", { name: "Saving…" })).toBeVisible();
    // Closing is never blocked: the browser can say it's online when the internet is gone.
    await expect(dialog.getByRole("button", { name: "Cancel" })).toBeEnabled();

    await context.setOffline(true);
    await expect(dialog.getByText("Not confirmed yet. It will finish when you're back online.")).toBeVisible();
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).toHaveCount(0);

    await context.setOffline(false);
    release();
    await expect(page.getByText('Added "Slow Squad".')).toBeVisible({ timeout: 45_000 });
    await page.reload();
    await expect(page.getByRole("heading", { name: "Slow Squad", level: 2 })).toBeVisible();
  });

  test("a save refused after its dialog was closed says so on the page", async ({ page }) => {
    const user = await createUser("teams-refused");
    await logIn(page, user);
    await uploadSample(page);
    await page.goto("/genshin/teams");
    await page.locator("main").getByRole("button", { name: "New team" }).first().click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Team name").fill("Lost Squad");
    await dialog.getByRole("button", { name: "Choose character for slot 1" }).click();
    const search = page.locator('[data-state="open"] input[aria-label="Search characters"]');
    await search.fill("Bennett");
    await search.press("Enter");
    await expect(search).toHaveCount(0);

    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route(/Firestore\/Write\/channel/, async (route) => {
      await held;
      await route.continue().catch(() => {});
    });
    await dialog.getByRole("button", { name: "Save team" }).click();
    await expect(dialog.getByRole("button", { name: "Saving…" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);

    // Another device deletes the upload, so Firestore has nothing to add the team to.
    const removed = await firestoreAs("owner", `users/${user.uid}/games/genshin`, "DELETE");
    expect(removed.ok).toBe(true);
    release();
    await expect(page.getByText("Couldn't save your team. Check your connection and try again.")).toBeVisible({ timeout: 45_000 });
    await expect(page.getByRole("heading", { name: "Lost Squad", level: 2 })).toHaveCount(0);
  });

  test("Suggest a team opens KQM ideas, prefills Edit first, and saves in one click", async ({ page }) => {
    await logIn(page, await createUser("teams-suggest"));
    await uploadSample(page);
    await page.goto("/genshin/teams");
    const main = page.locator("main");

    // Empty state button order: Suggest a team, then New team
    await main.getByRole("button", { name: "Suggest a team" }).first().click();
    const suggestDialog = page.getByRole("dialog", { name: "Suggest a team" });
    await expect(suggestDialog.getByRole("heading", { name: "Suggest a team" })).toBeVisible();
    await expect(suggestDialog.getByText("Pick a character above to see KQM team ideas built from characters you own.")).toBeVisible();

    await suggestDialog.getByRole("button", { name: "Choose character" }).click();
    const search = page.locator('[data-state="open"] input[aria-label="Search characters"]');
    await search.fill("Neuvillette");
    await search.press("Enter");
    await expect(suggestDialog.getByText("Neuvillette Hypercarry")).toBeVisible();

    // Edit first prefills New team
    await suggestDialog.getByRole("button", { name: "Edit first" }).first().click();
    const editorDialog = page.getByRole("dialog", { name: "New team" });
    await expect(editorDialog.getByRole("heading", { name: "New team" })).toBeVisible();
    await expect(editorDialog.getByLabel("Team name")).toHaveValue("Neuvillette Hypercarry");

    // Back to team ideas keeps the character
    await editorDialog.getByRole("button", { name: "Back to team ideas" }).click();
    await expect(editorDialog).toHaveCount(0);
    await expect(suggestDialog.getByText("Neuvillette Hypercarry")).toBeVisible();

    // 1-click Save team persists and switches card to Saved to My teams
    await suggestDialog.getByRole("button", { name: "Save team" }).first().click();
    await expect(suggestDialog.getByText("Saved to My teams").first()).toBeVisible();

    // The editor won't save an exact copy, and stays open to change it
    await suggestDialog.getByRole("button", { name: "Edit first" }).first().click();
    await editorDialog.getByRole("button", { name: "Save team" }).click();
    await expect(editorDialog.getByRole("alert")).toHaveText(
      'You already saved this team as "Neuvillette Hypercarry". Change a character to save a new one.',
    );
    await editorDialog.getByRole("button", { name: "Back to team ideas" }).click();

    // A flex slot takes any owned character, tagged "Your pick"; Escape in the search closes only the popover
    const card = suggestDialog.locator("article").first();
    await card.getByRole("button", { name: /^Swap / }).first().click();
    await page.getByRole("button", { name: "Choose another character…" }).click();
    await expect(search).toBeFocused();
    await expect(page.getByRole("group", { name: "Characters" }).getByRole("button", { name: /Neuvillette/ })).toBeDisabled();
    await page.keyboard.press("Escape");
    await expect(search).toHaveCount(0);
    await expect(suggestDialog).toBeVisible();
    await card.getByRole("button", { name: /^Swap / }).first().click();
    await page.getByRole("button", { name: "Choose another character…" }).click();
    await search.fill("Qiqi");
    await search.press("Enter");
    await expect(card.getByText("Your pick", { exact: true })).toBeVisible();
    await expect(card.getByText("Not every character here is in the KQM guide for this team.")).toBeVisible();
    await expect(suggestDialog.getByRole("status")).toContainText(/ is now Qiqi, level \d+\. Your pick\./);
    await card.getByRole("button", { name: "Save team" }).click();
    await expect(card.getByText("Saved to My teams")).toBeVisible();
  });
});
