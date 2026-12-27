import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { readXlsx } from "../src/lib/xlsx";
import { createUser, logIn, OLDER_EXPORT, SAMPLE_EXPORT, uploadSample, uploadText } from "./helpers";

test("an upload is saved to the account and shown on the overview and hub", async ({ page }) => {
  await logIn(page, await createUser(), "username");
  await uploadSample(page);

  const counts = page.getByRole("main");
  for (const [title, count] of [
    ["Characters", "91"],
    ["Weapons", "336"],
    ["Artifacts", "1,717"],
  ]) {
    await expect(counts.getByRole("link", { name: new RegExp(`${title}.*${count}`, "s") })).toBeVisible();
  }

  // It's stored in Firestore, not just in the page.
  await page.reload();
  await expect(page.getByRole("link", { name: "Characters 91" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Weapons 336" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Artifacts 1,717" })).toBeVisible();
  await page.goto("/dashboard");
  await expect(page.getByText("1,717")).toBeVisible();
});


test("Download spreadsheet saves the upload as three sheets with a row per item", async ({ page }) => {
  await logIn(page, await createUser());
  await uploadSample(page);

  await page.getByRole("button", { name: "Download spreadsheet" }).click();
  const dialog = page.getByRole("dialog", { name: "Download a spreadsheet" });
  await expect(dialog).toContainText("1,717 rows");
  // The preview shows each sheet's first rows, one tab at a time.
  await dialog.getByRole("button", { name: "Artifacts" }).click();
  await expect(dialog.getByRole("region", { name: "First 3 rows of the Artifacts sheet" }).getByRole("row")).toHaveCount(4);
  const [download] = await Promise.all([page.waitForEvent("download"), dialog.getByRole("button", { name: "Download" }).click()]);
  expect(download.suggestedFilename()).toMatch(/^gacha-savior-genshin-\d{4}-\d{2}-\d{2}\.xlsx$/);
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("button", { name: "Download spreadsheet" })).toBeFocused();

  const sheets = await readXlsx(new Uint8Array(readFileSync(await download.path())));
  expect(Object.keys(sheets)).toEqual(["Characters", "Weapons", "Artifacts"]);
  expect([sheets.Characters.length, sheets.Weapons.length, sheets.Artifacts.length]).toEqual([92, 337, 1718]);
  expect(sheets.Characters[0][0]).toBe("Name");
  expect(sheets.Artifacts[0]).toContain("Substat 4");
});

test("a new upload keeps the Traveler's element", async ({ page }) => {
  await logIn(page, await createUser());
  await uploadSample(page);

  await page.goto("/genshin/characters/Traveler");
  const element = page.getByRole("combobox", { name: "Your Traveler's element" });
  await element.click();
  await page.getByRole("option", { name: "Hydro" }).click();
  await expect(element).toHaveText("Hydro");

  // Move within the site, so the upload starts from the state already in the page.
  await page.getByRole("link", { name: "Overview" }).click();
  await expect(page).toHaveURL(/\/genshin$/);
  await page.getByLabel("Upload a GOOD export (.json)").setInputFiles(SAMPLE_EXPORT);
  await expect(page.getByRole("alert").filter({ hasText: "Saved" })).toBeVisible();

  // Both the page's copy and the saved one.
  await page.getByRole("link", { name: "Characters", exact: true }).click();
  await page.goto("/genshin/characters/Traveler");
  await expect(element).toHaveText("Hydro");
  await expect(page.getByText("Vaporize (Pyro + Hydro):")).toBeVisible();
});

test("a second upload lists what changed, once", async ({ page }) => {
  await logIn(page, await createUser());
  await page.goto("/genshin");
  await page.getByLabel("Upload a GOOD export (.json)").setInputFiles(OLDER_EXPORT);
  await expect(page.getByRole("alert").filter({ hasText: "Saved" })).toBeVisible();
  // A first upload has nothing to compare.
  await expect(page.getByRole("heading", { name: "Since your last upload" })).toHaveCount(0);

  await page.getByLabel("Upload a GOOD export (.json)").setInputFiles(SAMPLE_EXPORT);
  const changes = page.getByRole("region", { name: "Since your last upload" });
  await expect(changes).toBeVisible();
  for (const [count, label] of [
    ["18", "new characters"],
    ["58", "characters changed"],
    ["110", "new weapons"],
    ["1,312", "new artifacts"],
  ]) {
    await expect(changes.getByRole("definition").filter({ hasText: new RegExp(`^${count}$`) })).toBeVisible();
    await expect(changes.getByText(label, { exact: true })).toBeVisible();
  }
  // Two sentences, with a space between them.
  await expect(changes.getByText(/\w\. (This was|These were) probably used to refine or level another weapon\.$/)).toBeVisible();
  // Chevreuse is past the first eight changed characters.
  await expect(changes.getByText("Level 1 → 80")).toHaveCount(0);
  await changes.getByRole("button", { name: "Show all 58" }).click();
  await expect(changes.getByText("Level 1 → 80")).toBeVisible();
  await expect(changes.getByRole("button", { name: "Show fewer" })).toBeVisible();
  await changes.getByRole("button", { name: "Close the list of changes" }).click();
  await expect(changes).toHaveCount(0);
  await expect(page.locator("#main")).toBeFocused();

  // The same file again changes nothing.
  await page.getByLabel("Upload a GOOD export (.json)").setInputFiles(SAMPLE_EXPORT);
  await expect(page.getByRole("alert").filter({ hasText: "Saved" })).toContainText(
    "Nothing changed since your last upload"
  );
  await expect(changes).toHaveCount(0);
});

test.describe("upload errors", () => {
  test.beforeEach(async ({ page }) => {
    await logIn(page, await createUser());
    await page.goto("/genshin");
  });

  const cases = [
    {
      name: "a file that isn't an export",
      text: "[1, 2, 3]",
      message: "This file isn't a GOOD export. Export again from Inventory Kamera or Irminsul and choose the GOOD format.",
    },
    {
      name: "broken JSON",
      text: '{"format": "GOOD", ',
      message: "This file couldn't be read. It may be incomplete. Export it again and upload the new file.",
    },
    {
      name: "an export in another format",
      text: '{"format": "SomethingElse"}',
      message: "The file isn't in GOOD format. Export your data from Inventory Kamera or Irminsul and upload that file.",
    },
  ];
  for (const { name, text, message } of cases) {
    test(name, async ({ page }) => {
      await uploadText(page, text);
      const alert = page.getByRole("alert").filter({ hasText: "Upload failed" });
      await expect(alert).toContainText(message);
    });
  }
});
