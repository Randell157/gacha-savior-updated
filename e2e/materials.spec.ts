import { expect, test } from "@playwright/test";
import { createUser, logIn, uploadSample } from "./helpers";

test("the Materials tab groups the bag, searches it and says who uses each item", async ({ page }) => {
  await logIn(page, await createUser());
  await uploadSample(page);
  await page.goto("/genshin/materials");
  await expect(page.getByText("1,346 different items in your upload, grouped like the game's bag.")).toBeVisible();

  // One group at a time, picked with the chips; 24 tiles, then Show more.
  const groups = page.getByRole("group", { name: "Material groups" });
  await groups.getByRole("button", { name: /^Enemy drops/ }).click();
  await expect(groups.getByRole("button", { name: /^Enemy drops/ })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("heading", { level: 2 })).toHaveText("Enemy drops 130");
  const tiles = page.locator("main ul.grid > li");
  await expect(tiles).toHaveCount(24);
  await page.getByRole("button", { name: "Show 24 more (106 left)" }).click();
  await expect(tiles).toHaveCount(48);
  await page.getByRole("button", { name: "Show all 130" }).click();
  await expect(tiles).toHaveCount(130);
  await expect(page.getByRole("button", { name: /^Show \d+ more/ })).toHaveCount(0);

  // Weapon materials (and talent books) come all at once, under a heading per region.
  await groups.getByRole("button", { name: /^Weapon materials/ }).click();
  await expect(page.getByRole("heading", { level: 3 }).first()).toHaveText("Mondstadt · Cecilia Garden");
  await expect(page.getByRole("heading", { name: "Not from a domain" })).toBeVisible();
  await expect(tiles).toHaveCount(69);
  await expect(page.getByRole("button", { name: /^Show \d+ more/ })).toHaveCount(0);

  // Local specialties also come all at once, under plain region headings in the game's order.
  await groups.getByRole("button", { name: /^Local specialties/ }).click();
  await expect(page.getByRole("heading", { level: 3 }).first()).toHaveText("Mondstadt");
  await expect(page.getByRole("button", { name: /^Show \d+ more/ })).toHaveCount(0);
  await page.getByRole("button", { name: /^Windwheel Aster, / }).click();
  await expect(page.getByRole("region", { name: "Windwheel Aster" })).toContainText("Local specialties · Mondstadt");
  await page.keyboard.press("Escape");

  // Back to Weapon materials for the domain, days and weapons check.
  await groups.getByRole("button", { name: /^Weapon materials/ }).click();

  // A weapon material: its domain and days, and the weapons that use it.
  const tile = page.getByRole("button", { name: /^Tile of Decarabian's Tower, 23/ });
  await tile.click();
  await expect(tile).toHaveAttribute("aria-expanded", "true");
  const detail = page.getByRole("region", { name: "Tile of Decarabian's Tower" });
  await expect(detail).toContainText("Cecilia Garden, Mondstadt");
  await expect(detail).toContainText("Open on Monday, Thursday and Sunday.");
  await expect(detail).toContainText("Weapons (15)");
  await expect(detail.getByRole("link", { name: "Favonius Sword" })).toHaveAttribute("href", "/genshin/weapons/FavoniusSword");
  await detail.getByRole("button", { name: "Show all 15" }).click();
  await expect(detail.getByRole("link")).toHaveCount(15);
  // Escape closes it from inside it, putting focus back on its tile, or from the tile itself.
  await detail.getByRole("link", { name: "Favonius Sword" }).focus();
  await page.keyboard.press("Escape");
  await expect(detail).toHaveCount(0);
  await expect(tile).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(tile).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Escape");
  await expect(tile).toHaveAttribute("aria-expanded", "false");
  await expect(tile).toBeFocused();

  // Search looks through every group.
  await page.getByLabel("Search materials").fill("guide freedom");
  await expect(page.getByRole("status").filter({ hasText: "match" })).toHaveText("1 match");
  await expect(groups).toHaveCount(0);
  await page.getByRole("button", { name: /^Guide to Freedom, 147/ }).click();
  const book = page.getByRole("region", { name: "Guide to Freedom" });
  await expect(book).toContainText("Forsaken Rift, Mondstadt");
  await expect(book).toContainText("Characters (6)");
  await expect(book.getByRole("link", { name: "Amber" })).toHaveAttribute("href", "/genshin/characters/Amber");

  // Plain words for an item nothing uses, and for an empty search.
  await page.getByLabel("Search materials").fill("windwheel");
  await expect(page.getByRole("heading", { level: 3, name: "Mondstadt" })).toBeVisible();
  await page.getByLabel("Search materials").fill("apple");
  await page.getByRole("button", { name: /^Apple, / }).click();
  await expect(page.getByRole("region", { name: "Apple" })).toContainText("None of your characters or weapons use this.");
  await page.getByLabel("Search materials").fill("zzzz");
  await expect(page.getByText('No materials match "zzzz".')).toBeVisible();
  await page.getByRole("button", { name: "Clear search" }).click();
  await expect(groups).toBeVisible();
});
