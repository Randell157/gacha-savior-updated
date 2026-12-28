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

    await guide.getByRole("button", { name: "Next" }).click();
    // On the overview, step 2 points at the upload box instead of drawing it.
    await expect(page.getByRole("dialog")).toContainText("Close this guide, then drop your .json file in the upload box");
    await expect(page.getByRole("dialog").getByRole("img")).toHaveCount(0);
    await page.getByRole("button", { name: "Next" }).click();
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
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await expect(page.getByText("Last uploaded")).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  test("signed out, Features replays it and ends on Create account", async ({ page }) => {
    await page.goto("/features");
    await page.getByRole("main").getByRole("button", { name: "Quick guide" }).click();
    await expect(page.getByRole("dialog").getByRole("img", { name: /saves a \.json file/ })).toBeVisible();
    await page.getByRole("button", { name: "Next" }).click();
    await expect(page.getByRole("dialog").getByRole("img", { name: /upload box/ })).toBeVisible();
    await page.getByRole("button", { name: "Next" }).click();
    await expect(page.getByRole("dialog").getByRole("link", { name: "Create account" })).toBeVisible();
  });
});
