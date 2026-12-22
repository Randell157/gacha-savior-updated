import { expect, test } from "@playwright/test";
import { createUser, logIn, uniqueName, uploadSample } from "./helpers";

test.describe("public profiles", () => {
  test("unknown username shows the missing page with noindex metadata", async ({ page }) => {
    await page.goto(`/u/${uniqueName("missing")}`);
    await expect(page.getByRole("heading", { level: 1, name: "No public profile here" })).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    await expect(page).toHaveTitle("Public profile · Gacha Savior");
  });

  test("switch, live updates, signed-out view, rename, switch off and delete upload", async ({ page, browser }) => {
    const user = await createUser("public");
    await logIn(page, user);

    // Disabled with no upload.
    await page.goto("/profile");
    const toggle = page.getByRole("switch", { name: /Show my showcases on a public page/ });
    await expect(toggle).toBeDisabled();
    await expect(page.getByText(/Anyone who has the link or knows your username/)).toBeVisible();

    // Upload, then switch on with nobody in a showcase yet.
    await uploadSample(page);
    await page.goto("/profile");
    await expect(toggle).toBeEnabled();
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-checked", "true");
    await expect(toggle).toBeFocused();
    await expect(page.getByText("Nobody is in your showcases yet, so the page is empty.")).toBeVisible();

    // Signed-out visitor in a fresh context sees the empty state and server-filled title without private fields.
    const visitorContext = await browser.newContext();
    const visitor = await visitorContext.newPage();
    const leaked: string[] = [];
    visitor.on("response", async (res) => {
      try {
        const body = await res.text();
        if (body.includes(user.email) || body.includes(user.uid)) leaked.push(res.url());
      } catch {
        /* ignore non-text responses */
      }
    });

    await visitor.goto(`/u/${user.username}`);
    await expect(visitor.getByRole("heading", { level: 1, name: user.username })).toBeVisible();
    await expect(visitor).toHaveTitle(`${user.username}'s showcase · Gacha Savior`);
    await expect(visitor.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    await expect(visitor.getByText(`${user.username} hasn't added any characters to this showcase yet.`)).toBeVisible();

    // Pick characters in two showcases on the signed-in overview.
    await page.goto("/genshin");
    await page.getByRole("button", { name: "Choose characters" }).click();
    await page.keyboard.type("amb");
    await page.keyboard.press("Enter");
    await page.getByRole("button", { name: "Fill empty slots" }).click();
    await page.getByRole("menuitem", { name: "By highest Total CV" }).click();
    await page.getByRole("button", { name: "New showcase" }).click();
    await page.getByRole("button", { name: "Fill empty slots" }).click();
    await page.getByRole("menuitem", { name: "By highest level, then talents" }).click();
    await page.getByRole("button", { name: "Done" }).click();
    await expect(page.locator("#build")).toBeVisible();

    // Signed-out visitor sees both showcases, keyboard tabs, read-only card and closing line.
    await expect(async () => {
      await visitor.reload();
      await expect(visitor.getByRole("tab", { name: "Showcase 2" })).toBeVisible();
    }).toPass({ timeout: 15_000 });
    await expect(visitor.getByRole("tab", { name: "Showcase", exact: true })).toHaveAttribute("aria-selected", "true");
    await expect(visitor.getByRole("button", { name: "Save as image" })).toHaveCount(0);
    await expect(visitor.locator('#build a[href^="/genshin/characters/"], #build a[href^="/genshin/weapons/"]')).toHaveCount(0);
    await expect(visitor.getByRole("link", { name: "See what it does" })).toBeVisible();
    await expect(visitor.locator("#build")).toContainText("Amber · Showcase");
    await visitor.getByRole("tab", { name: "Showcase", exact: true }).focus();
    await visitor.keyboard.press("ArrowRight");
    await expect(visitor.getByRole("tab", { name: "Showcase 2" })).toBeFocused();
    await expect(visitor.getByRole("tab", { name: "Showcase 2" })).toHaveAttribute("aria-selected", "true");
    await visitor.keyboard.press("ArrowLeft");
    await expect(visitor.getByRole("tab", { name: "Showcase", exact: true })).toBeFocused();
    await visitor.keyboard.press("End");
    await expect(visitor.getByRole("tab", { name: "Showcase 2" })).toBeFocused();
    await visitor.keyboard.press("Home");
    await expect(visitor.getByRole("tab", { name: "Showcase", exact: true })).toBeFocused();
    await expect(visitor.locator("#build")).toContainText("Amber · Showcase");

    // Owner viewing their own link sees the owner banner.
    await page.goto(`/u/${user.username}`);
    await expect(page.getByText("This is your public profile, as visitors see it.")).toBeVisible();
    await page.goto("/profile");
    expect(await visitor.content()).not.toContain(user.email);
    expect(await visitor.content()).not.toContain(user.uid);
    expect(leaked).toEqual([]);

    // Rename moves the link; old link stops working.
    const renamed = uniqueName("pubren");
    await page.getByRole("button", { name: "Change username" }).click();
    await expect(page.getByText("Your public profile moves to the new name, and the old link stops working.")).toBeVisible();
    await page.getByLabel("New username").fill(renamed);
    await page.getByLabel("Current password").fill(user.password);
    await page.getByRole("button", { name: "Save username" }).click();
    await expect(page.getByText("Your username was changed.")).toBeVisible();

    await visitor.goto(`/u/${user.username}`);
    await expect(visitor.getByRole("heading", { level: 1, name: "No public profile here" })).toBeVisible();
    await visitor.goto(`/u/${renamed}`);
    await expect(visitor.getByRole("heading", { level: 1, name: renamed })).toBeVisible();
    await expect(visitor).toHaveTitle(`${renamed}'s showcase · Gacha Savior`);

    // Turn off removes the page.
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-checked", "false");
    await visitor.goto(`/u/${renamed}`);
    await expect(visitor.getByRole("heading", { level: 1, name: "No public profile here" })).toBeVisible();

    // Turn back on, then Delete upload warns about the public profile and turns it off.
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-checked", "true");
    await page.getByRole("button", { name: "Delete upload" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("Your public profile goes too.")).toBeVisible();
    await dialog.getByRole("button", { name: "Delete upload" }).click();
    await expect(page.getByText("Your upload was deleted, and your public profile is off.")).toBeVisible();
    await visitor.goto(`/u/${renamed}`);
    await expect(visitor.getByRole("heading", { level: 1, name: "No public profile here" })).toBeVisible();

    await visitorContext.close();
  });
});
