import { expect, test } from "@playwright/test";
import { createUser, logIn, uploadSample } from "./helpers";

test("collection progress counts the roster and opens it filtered", async ({ page }) => {
  await logIn(page, await createUser());
  await uploadSample(page);
  await page.goto("/genshin/characters");
  await page.getByRole("navigation", { name: "Characters views" }).getByRole("link", { name: "Collection" }).click();
  await expect(page).toHaveURL(/\/genshin\/characters\/collection$/);
  await expect(page.getByText("91 of 124 owned")).toBeVisible();

  // Each bar names who's missing; the switch hides the faces.
  const pyro = page.getByRole("link", { name: /^Pyro\s*13 of 18 · 72%/ });
  await expect(pyro).toContainText("Missing: Durin, Hu Tao, Klee, Lyney, Nicole");
  const showMissing = page.getByRole("switch", { name: "Show who's missing" });
  await showMissing.click();
  await expect(showMissing).toHaveAttribute("aria-checked", "false");
  await expect(pyro).not.toContainText("Missing:");
  await showMissing.click();

  // Milestones: closest to done first, with the 4★ C6 line explaining what's left.
  const milestones = page.getByRole("region", { name: "Milestones" });
  await expect(milestones.getByRole("link").first()).toContainText("Every Dendro character");
  await expect(milestones.getByRole("link", { name: /^All 4★s at C6/ })).toContainText("18 owned below C6, 4 not owned");
  await expect(milestones.getByRole("link", { name: /^All 4★s at C6/ })).toContainText("Not at C6: Alyosha");

  // A bar opens the roster with only that filter, owned and not.
  await pyro.click();
  await expect(page).toHaveURL(/\/genshin\/characters$/);
  await expect(page.getByText("Showing 18 of 124 characters.")).toBeVisible();
  await expect(page.getByRole("group", { name: "Filter by element" }).getByRole("button", { name: "Pyro" })).toHaveAttribute("aria-pressed", "true");
});

test("signed out, collection progress shows the sample account", async ({ page }) => {
  await page.goto("/genshin/characters/collection");
  await expect(page.getByText("You're not logged in.")).toBeVisible();
  await expect(page.getByText("8 of 124 owned")).toBeVisible();
});
