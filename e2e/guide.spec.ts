import { expect, test } from "@playwright/test";
import { createUser, logIn, uploadSample } from "./helpers";

test.describe("Quick guide", () => {
  test("opens once for an account with no upload, and replays from the three places", async ({ page }) => {
    const user = await createUser("guide");
    await logIn(page, user, "email", { guide: true });
    await page.goto("/genshin");
    const guide = page.getByRole("dialog", { name: /Get your export/ });
    await expect(guide).toBeVisible();
    await expect(guide.getByRole("heading")).toBeFocused();

    // A tap outside leaves it open.
    await page.mouse.click(5, 5);
    await expect(guide).toBeVisible();

    await guide.getByRole("button", { name: "Next", exact: true }).click();
    // On the overview, step 2 points at the upload box instead of drawing it.
    await expect(page.getByRole("dialog")).toContainText("Close this guide, then drop your .json file in the upload box");
    await expect(page.getByRole("dialog").getByRole("img")).toHaveCount(0);
    await page.getByRole("dialog").getByRole("button", { name: "Next", exact: true }).click();
    await expect(page.getByRole("heading", { name: /Step 3 of 3: Find your way around/ })).toBeFocused();
    await page.getByRole("button", { name: "Upload my export" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "choose a file" })).toBeFocused();

    await page.reload();
    await expect(page.getByRole("button", { name: "choose a file" })).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);

    const panelLink = page.locator("details").getByRole("button", { name: "Quick guide" });
    await panelLink.click();
    await page.keyboard.press("Escape");
    await expect(panelLink).toBeFocused();

    await page.getByRole("banner").getByRole("button", { name: user.username }).click();
    await page.getByRole("menuitem", { name: "Quick guide" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.getByRole("button", { name: "Skip" }).click();

    await page.goto("/features");
    await page.getByRole("main").getByRole("button", { name: "Quick guide" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
  });

  test("doesn't open for an account with an upload", async ({ page }) => {
    await logIn(page, await createUser("guided"));
    await uploadSample(page);
    await page.evaluate(() => {
      for (const k of Object.keys(localStorage)) {
        if (k.startsWith("gachasavior:guide:seen:")) localStorage.removeItem(k);
      }
    });
    await page.reload();
    await expect(page.getByText("Last uploaded")).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  test("signed out, Features replays it and ends on Create account", async ({ page }) => {
    await page.goto("/features");
    await page.getByRole("main").getByRole("button", { name: "Quick guide" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("img", { name: /saves a \.json file/ })).toBeVisible();
    await dialog.getByRole("button", { name: "Next", exact: true }).click();
    await expect(dialog.getByRole("img", { name: /upload box/ })).toBeVisible();
    await dialog.getByRole("button", { name: "Next", exact: true }).click();
    await expect(dialog.getByRole("link", { name: "Create account" })).toBeVisible();
  });
});

test.describe("Page guides", () => {
  test("never auto-open and open from the Guide button on Wishes, Planner, Artifacts and Endgame", async ({ page }) => {
    // Signed out: Wishes (sample) and Endgame have live switchers; Planner and Artifacts fall back to drawings.
    await page.goto("/genshin/wishes");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    const wishesBtn = page.getByRole("button", { name: "Guide: Wishes" });
    await wishesBtn.click();
    await expect(page.getByRole("heading", { name: /Step 1 of 3: Import your wish history/ })).toBeFocused();
    await expect(page.getByRole("dialog")).toContainText("sample wish history");
    await page.getByRole("dialog").getByRole("button", { name: "Next", exact: true }).click();
    await expect(page.getByRole("heading", { name: /Step 2 of 3: Switch views/ })).toBeFocused();
    await page.getByRole("dialog").getByRole("button", { name: "Next", exact: true }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Done", exact: true }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(wishesBtn).toBeFocused();

    await page.goto("/genshin/planner");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await page.getByRole("button", { name: "Guide: Planner" }).click();
    await expect(page.getByRole("dialog").getByRole("img", { name: /Add a character/ })).toBeVisible();
    await page.keyboard.press("Escape");

    await page.goto("/genshin/artifacts");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await page.getByRole("button", { name: "Guide: Artifacts" }).click();
    await expect(page.getByRole("dialog").getByRole("img", { name: /Equipped, All, Unequipped/ })).toBeVisible();
    await page.keyboard.press("Escape");

    await page.goto("/genshin/endgame");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await page.getByRole("button", { name: "Guide: Endgame modes" }).click();
    await expect(page.getByRole("heading", { name: /Step 1 of 5: Pick a mode/ })).toBeFocused();
    await page.getByRole("button", { name: "Skip" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  test("points at enabled controls when signed in with an upload", async ({ page }) => {
    await logIn(page, await createUser("pageguides"));
    await uploadSample(page);

    await page.goto("/genshin/planner");
    await page.getByRole("button", { name: "Guide: Planner" }).click();
    await expect(page.getByRole("dialog")).toContainText("Add a character");
    await expect(page.getByRole("dialog").getByRole("img")).toHaveCount(0);
    await page.getByRole("dialog").getByRole("button", { name: "Next", exact: true }).click();
    await expect(page.getByRole("dialog").getByRole("img", { name: /Everything still needed/ })).toBeVisible();
    await page.keyboard.press("Escape");

    await page.goto("/genshin/artifacts");
    await page.getByRole("button", { name: "Guide: Artifacts" }).click();
    await expect(page.getByRole("dialog").getByRole("img")).toHaveCount(0);
    await page.keyboard.press("Escape");
  });
});
