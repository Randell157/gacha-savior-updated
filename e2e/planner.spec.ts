import { expect, test } from "@playwright/test";
import { createUser, logIn, uploadSample } from "./helpers";

test("a character's plan, saved to the Planner tab and added up there", async ({ page }) => {
  await logIn(page, await createUser());
  await uploadSample(page);

  // Chevreuse is Lv 80 with talents 1 / 8 / 1 in the sample.
  await page.goto("/genshin/characters/Chevreuse");
  const plan = page.getByRole("region", { name: "Plan" });
  await expect(plan.getByText("2 materials still short.")).toBeVisible();
  await plan.getByRole("button", { name: "Raise Skill target" }).click();
  for (let i = 0; i < 8; i++) await plan.getByRole("button", { name: "Raise Burst target" }).click();
  // Crafting from lower tiers covers the Philosophies of Order and Mechanical Spur Gears.
  await expect(plan.getByText("2 materials still short. You can craft 2 more from lower tiers.")).toBeVisible();
  // Bars come first; the Table view has the rows checked here.
  await expect(plan.getByRole("button", { name: "Bars", pressed: true })).toBeVisible();
  await plan.getByRole("button", { name: "Table" }).click();
  // The note is shown under the name and read once, in the Missing cell, by screen readers.
  const order = plan.getByRole("row", { name: /Philosophies of Order/ });
  await expect(order.locator("th")).toContainText("Craft 19 from 57 Guide to Order (craft 8 of those from 24 Teachings of Order)");
  await expect(order).toContainText("None once you craft");
  const unihorn = plan.getByRole("row", { name: /Fontemer Unihorn/ });
  await expect(unihorn).toContainText("20");
  await expect(unihorn).toContainText("17");
  await expect(plan.getByRole("row", { name: /Mora/ })).toContainText("Not in your export");
  await expect(plan.getByText("Covered by your books")).toBeVisible();

  // Bars, remembered on the next page.
  await plan.getByRole("button", { name: "Bars" }).click();
  await expect(plan.getByText("3 / 20 · 17 missing")).toBeVisible();

  await plan.getByRole("button", { name: "Add to planner" }).click();
  await expect(plan.getByText("Added to the Planner tab.")).toBeVisible();
  await expect(plan.getByRole("link", { name: "In your planner" })).toBeVisible();

  // All eight Genshin links show at Playwright's 1,280 px, in the row under the bar.
  await page.getByRole("navigation", { name: "Genshin Impact" }).getByRole("link", { name: "Planner" }).click();
  await expect(page).toHaveURL(/\/genshin\/planner$/);
  await expect(page.getByText("Lv 80 → 90 · Talents 1 / 8 / 1 → 1 / 9 / 9")).toBeVisible();
  await expect(page.getByRole("button", { name: "Bars", pressed: true })).toBeVisible();

  // Add a weapon from the tab: Citlali's Thrilling Tales of Dragon Slayers, Lv 1.
  await page.getByRole("button", { name: "Add a weapon" }).click();
  await page.getByRole("textbox", { name: "Search by weapon or character" }).fill("thrilling citlali");
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Plan for Thrilling Tales of Dragon Slayers" });
  await dialog.getByRole("button", { name: "Add to planner" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Add a weapon" })).toBeFocused();
  await expect(page.getByText("Lv 1 → 90 · equipped by Citlali")).toBeVisible();

  const total = page.getByRole("region", { name: "Everything still needed" });
  await expect(total.getByText("All 2 plans added up, based on your last upload")).toBeVisible();
  await expect(total.getByText("Weapon EXP")).toBeVisible();
  await expect(total.getByText("3 / 20 · 17 missing")).toBeVisible();

  // Saved with the account.
  await page.reload();
  await expect(page.getByRole("button", { name: /^Remove/ })).toHaveCount(2);

  // Today's farming list: the weapon is still 3 Boreal Wolf's Nostalgia short, from
  // Cecilia Garden (Tuesday and Friday), so it's today's or under "Other days".
  // Chevreuse can craft her 19 Philosophies of Order, so Pale Forgotten Glory isn't listed.
  const farming = page.getByRole("region", { name: /^Today's farming: (Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day$/ });
  await expect(farming).toContainText("Cecilia Garden");
  await expect(farming).toContainText(/for Thrilling Tales of Dragon Slayers \(Citlali\)/i);
  await expect(farming).not.toContainText("Pale Forgotten Glory");
  await expect(farming).toContainText("Resets at 4 AM your time");
  await expect(farming).toContainText(/Resets in (\d+h \d+m|\d+m|under a minute)/);

  // Switching Chevreuse off leaves her card but drops her from the totals.
  const chevreuseSwitch = page.getByRole("switch", { name: "Count Chevreuse in the totals" });
  await chevreuseSwitch.click();
  await expect(chevreuseSwitch).toHaveAttribute("aria-checked", "false");
  await expect(total.getByText("1 of 2 plans added up (1 switched off), based on your last upload")).toBeVisible();
  await expect(page.getByRole("switch", { name: /^Characters/ })).toHaveAttribute("aria-checked", "false");
  await page.reload();
  await expect(chevreuseSwitch).toHaveAttribute("aria-checked", "false");
  await page.getByRole("switch", { name: /^Characters/ }).click();
  await expect(chevreuseSwitch).toHaveAttribute("aria-checked", "true");
  await expect(total.getByText("All 2 plans added up, based on your last upload")).toBeVisible();

  // Switching the weapon off drops its domain from the farming list, and on brings it back.
  const weaponSwitch = page.getByRole("switch", { name: "Count Thrilling Tales of Dragon Slayers (Citlali) in the totals" });
  await weaponSwitch.click();
  await expect(farming).not.toContainText("Cecilia Garden");
  await weaponSwitch.click();
  await expect(farming).toContainText("Cecilia Garden");

  // Edit, then remove.
  await page.getByRole("button", { name: "Edit Chevreuse's plan" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Lower Burst target" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Talents 1 / 8 / 1 → 1 / 9 / 8")).toBeVisible();
  await expect(page.getByRole("button", { name: "Edit Chevreuse's plan" })).toBeFocused();
  await page.getByRole("button", { name: "Remove Chevreuse from your planner" }).click();
  await expect(page.getByText("Removed Chevreuse from your planner.")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Remove/ })).toHaveCount(1);
});

test("a weapon page plans the copy you pick", async ({ page }) => {
  await logIn(page, await createUser());
  await uploadSample(page);
  await page.goto("/genshin/weapons/FavoniusSword");
  const plan = page.getByRole("region", { name: "Plan" });
  // Starts on a copy below its cap: the unequipped Lv 1.
  await expect(plan.getByRole("combobox", { name: "Copy" })).toContainText("Unequipped · Lv 1");
  await expect(plan.getByText("Weapon EXP")).toBeVisible();
  await plan.getByRole("combobox", { name: "Copy" }).click();
  await page.getByRole("option", { name: /Equipped by Kaedehara Kazuha/ }).click();
  await expect(plan.getByText("Nothing to farm. You've already reached these targets.")).toBeVisible();
});
