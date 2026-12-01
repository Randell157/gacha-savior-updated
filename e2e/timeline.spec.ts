import { expect, test } from "@playwright/test";
import { createUser, firestoreAs, idTokenFor, logIn, OLDER_EXPORT, uploadSample } from "./helpers";

test("the timeline seeds a point for an older upload, adds one per upload and goes with Delete upload", async ({ page }) => {
  const user = await createUser("timeline");
  const token = await idTokenFor(user);
  const timelineDoc = `users/${user.uid}/games/genshin/timeline/points`;
  await logIn(page, user);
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
