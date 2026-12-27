import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { COUNTS_FILE, createUser, logIn, uploadSample, WISH_FILE, wishInput } from "./helpers";

// The Wishes page (Phase 5). The made-up exports: wishes-older.json (1,253
// wishes) and wishes-newer.json (1,004, 476 of them also in the older one) for
// UID 800000001, and wishes-paimon.xlsx, the older wishes as a paimon.moe file.
// Merged, they make 1,781 wishes; on Character Event, 1,137 wishes, pity 6,
// 17 5★s averaging 66.5, and the next 5★ a 50/50.

const importDone = (page: Page) => page.getByRole("alert").filter({ hasText: "Import complete" });
const viewButton = (page: Page, name: string) => page.getByRole("group", { name: "View" }).getByRole("button", { name });
const importFailed = (page: Page) => page.getByRole("alert").filter({ hasText: "Import failed" });

test("signed out, the page shows the made-up history with a log-in banner", async ({ page }) => {
  await page.goto("/genshin/wishes");
  await expect(page.getByText("This is a made-up wish history.")).toBeVisible();
  await expect(page.getByText("6 / 90")).toBeVisible();
  await expect(page.getByText("66.5")).toBeVisible();
  await expect(page.getByText("Next 5★: 50/50")).toBeVisible();
  // Primogems and the 50/50 record (1A from .mockups/wish-additions.html).
  await expect(page.getByText("≈ 181,920 Primogems")).toBeVisible();
  await expect(page.getByText("5 won", { exact: true })).toBeVisible();
  await expect(page.getByText("6 lost", { exact: true })).toBeVisible();
  await expect(page.getByText("45% of your 50/50s won")).toBeVisible();
  // Downloading needs an account.
  await expect(page.getByRole("button", { name: "Download" })).toHaveCount(0);

  // Pressing a chart month with a 5★ turns the history to it and highlights it.
  const chart = page.getByRole("region", { name: "Wishes per month" });
  await chart.getByRole("button", { name: "Feb 2024: 53 wishes, 5★: Jean. Show in the history" }).press("Enter");
  await expect(page.getByText("Page 2 of 2")).toBeVisible();
  await expect(page.locator("li[data-picked]")).toHaveCount(1);
  await expect(page.locator("li[data-picked]")).toContainText("Jean");
  await expect(page.getByText("Found in the 5★ history: Jean, Feb 14, 2024.")).toBeAttached();
  await chart.getByRole("button", { name: /^Jan 2026: .*Varesa. Show in the history$/ }).click();
  await expect(page.getByText("Page 1 of 2")).toBeVisible();
  await expect(page.locator("li[data-picked]")).toContainText("Varesa");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.locator("li[data-picked]")).toHaveCount(0);
});

test("signed out, the Banners view puts the made-up history on each banner", async ({ page }) => {
  // Phase 10 step 4 (layout A and pick 1 from .mockups/banners-view.html).
  await page.goto("/genshin/wishes");
  const view = page.getByRole("group", { name: "View" });
  await expect(view.getByRole("button", { name: "History" })).toHaveAttribute("aria-pressed", "true");
  await view.getByRole("button", { name: "Banners" }).click();
  // Chapters by major version (step 5, pick A from .mockups/banners-chapters.html), newest first.
  const newest = page.getByRole("region", { name: "Version 6 · Nod-Krai" });
  await expect(newest.getByRole("heading", { level: 3 })).toHaveText("Version 6 · Nod-Krai");
  await expect(newest).toContainText("from Sep 10, 2025");
  // The list ends at the newest wish (6.3 phase 1), not at the newest banner.
  await expect(newest.getByRole("heading", { level: 4 }).first()).toHaveText("6.3 · Phase 1");
  const phase = newest.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "6.2 · Phase 2" }) });
  await expect(phase).toContainText("61 wishes");
  await expect(phase).toContainText("Varesa at 79");
  await expect(phase).toContainText("Won 50/50");
  // See more adds 10 phases at a time and moves focus to the first new one.
  await expect(page.getByRole("heading", { level: 4 })).toHaveCount(10);
  await page.getByRole("button", { name: /^See 10 more · 27 older phases left$/ }).click();
  await expect(page.getByRole("heading", { level: 4 })).toHaveCount(20);
  await expect(page.getByRole("heading", { level: 4 }).nth(10)).toBeFocused();
  await expect(page.getByRole("region", { name: "Version 5 · Natlan" }).getByRole("heading", { level: 3 })).toHaveText("Version 5 · Natlan");
  await page.getByRole("button", { name: /^See 10 more/ }).click();
  await page.getByRole("button", { name: /^See 7 more · 7 older phases left$/ }).click();
  await expect(page.getByText("That's every banner back to your first wish.")).toBeVisible();
  // Every wish in the sample is on a listed banner.
  await expect(page.getByText(/on any banner in the site's list/)).toHaveCount(0);
});

test("signed out, the contents jump down the Banners view", async ({ page }) => {
  // Phase 10 step 6 (pick A1 from .mockups/banners-toc.html): a numbered table of contents beside the ledger
  // (the test browser is 1,280 px wide, so it shows beside it, open).
  await page.goto("/genshin/wishes");
  await page.getByRole("group", { name: "View" }).getByRole("button", { name: "Banners" }).click();
  const toc = page.getByRole("navigation", { name: "Contents" });
  await expect(toc.getByRole("link", { name: "1. 6.0 · Nod-Krai" })).toBeVisible();
  await expect(toc.getByRole("link", { name: /^1\.1\. Version 6\.3/ })).toBeVisible();
  await expect(page.getByRole("heading", { level: 4 })).toHaveCount(10);
  // A chapter shows every phase down to the end of it and moves focus to its band.
  await toc.getByRole("link", { name: "3. 4.0 · Fontaine" }).click();
  await expect(page.getByRole("heading", { level: 4 })).toHaveCount(37);
  await expect(page.getByRole("heading", { level: 3, name: "Version 4 · Fontaine" })).toBeFocused();
  await expect(page.getByRole("button", { name: /^See \d+ more/ })).toHaveCount(0);
  // A version already shown only scrolls, to its newest phase.
  await toc.getByRole("link", { name: /^2\.1\. Version 5\.8/ }).click();
  await expect(page.getByRole("heading", { level: 4, name: "5.8 · Phase 2" })).toBeFocused();
  await expect(page.getByRole("heading", { level: 4 })).toHaveCount(37);
});

test("Pull savings counts wishes by a day from the saved pity and keeps the numbers with the account", async ({ page }) => {
  // Phase 10 step 7 (layout A, answer 1 from .mockups/pull-savings.html). Income is left at 0,
  // so the answer doesn't depend on today's date.
  await logIn(page, await createUser());
  await page.goto("/genshin/wishes");
  await wishInput(page).setInputFiles(WISH_FILE("wishes-newer.json"));
  await expect(importDone(page)).toBeVisible();
  await page.getByRole("group", { name: "View" }).getByRole("button", { name: "Pull savings" }).click();
  const savings = page.getByRole("region", { name: "Pull savings" });
  await expect(savings).toContainText("6 pity, and your next 5★ is a 50/50.");
  // The how-to starts closed and opens on a click.
  await expect(savings.getByText("Your 90th wish since the last 5★ is always a 5★.")).toBeHidden();
  await savings.getByText("How to use Pull savings").click();
  await expect(savings.getByText("Your 90th wish since the last 5★ is always a 5★.")).toBeVisible();
  await savings.getByLabel("Primogems", { exact: true }).fill("12,480");
  await savings.getByLabel("Intertwined Fates").fill("14");
  await savings.getByRole("button", { name: "In 3 weeks" }).click();
  await expect(savings.getByText(/you'll have 92 wishes: enough to reach hard pity, so at least one 5★, but 82 short of a sure featured 5★/)).toBeVisible();
  await expect(savings.getByRole("img", { name: /^6 pity now; 92 wishes by .* would take it to 98\./ })).toBeVisible();

  // Kept with the account: saved a moment after typing stops, and read back on a fresh load.
  await page.waitForTimeout(1_500);
  await page.reload();
  await page.getByRole("group", { name: "View" }).getByRole("button", { name: "Pull savings" }).click();
  await expect(savings.getByLabel("Primogems", { exact: true })).toHaveValue("12480");
  await expect(savings.getByLabel("Intertwined Fates")).toHaveValue("14");
  await expect(savings.getByText(/you'll have 92 wishes/)).toBeVisible();

  await savings.getByLabel("Wish by").fill("2020-01-01");
  await expect(savings.getByText("That day has passed. Pick today or a later day.")).toBeVisible();

  // The overview's Materials card shows the saved Primogems beside Mora, linking back to Pull savings.
  await uploadSample(page);
  const primogems = page.getByRole("link", { name: /^12,480, from Pull savings/ });
  await expect(primogems).toBeVisible();
  await expect(primogems).toHaveAttribute("href", "/genshin/wishes?view=savings");
  await primogems.click();
  await expect(viewButton(page, "Pull savings")).toHaveAttribute("aria-pressed", "true");
});

test("the overview's Primogems link opens Pull savings here and in a new tab", async ({ page, context }) => {
  await logIn(page, await createUser());
  await page.goto("/genshin/wishes");
  await wishInput(page).setInputFiles(WISH_FILE("wishes-newer.json"));
  await expect(importDone(page)).toBeVisible();
  await viewButton(page, "Banners").click();
  await uploadSample(page);
  // Nothing saved in Pull savings yet, so the link asks for the numbers.
  const link = page.getByRole("link", { name: "Add them in Pull savings" });

  // A new tab opens on Pull savings, and this tab keeps its own view.
  const [opened] = await Promise.all([context.waitForEvent("page"), link.click({ modifiers: ["ControlOrMeta"] })]);
  await expect(viewButton(opened, "Pull savings")).toHaveAttribute("aria-pressed", "true");
  await opened.close();
  await page.getByRole("link", { name: "Wishes", exact: true }).first().click();
  await expect(viewButton(page, "Banners")).toHaveAttribute("aria-pressed", "true");

  // In this tab the address wins over the remembered view, and Back returns to the overview.
  await page.goBack();
  await link.click();
  await expect(viewButton(page, "Pull savings")).toHaveAttribute("aria-pressed", "true");
  await expect(page).toHaveURL(/\/genshin\/wishes$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/genshin$/);
  await expect(link).toBeVisible();
});

test("a ?view= address wins once, then a reload keeps the player's choice, offline too", async ({ page, context }) => {
  await page.goto("/genshin/wishes");
  await viewButton(page, "Banners").click();
  await page.goto("/genshin/wishes?view=savings");
  await expect(viewButton(page, "Pull savings")).toHaveAttribute("aria-pressed", "true");
  await expect(page).toHaveURL(/\/genshin\/wishes$/);
  // The dev server has no service worker, so offline only the open page is checked here.
  await context.setOffline(true);
  await viewButton(page, "History").click();
  await expect(viewButton(page, "History")).toHaveAttribute("aria-pressed", "true");
  await context.setOffline(false);
  await page.reload();
  await expect(viewButton(page, "History")).toHaveAttribute("aria-pressed", "true");
});

test("Pull savings fills from an Inventory Kamera counts file and counts Starglitter and Stardust", async ({ page }) => {
  // Phase 10 step 8 (picks A and 2 from .mockups/pull-savings.html). The made-up counts file has
  // 14,320 Primogems, 9 Intertwined Fates, 31 Acquaint Fates, 67 Starglitter and 425 Stardust.
  // Wishing today: no income and no shop reset, so 89 + 9 + 13 + 0 = 111 wishes.
  await logIn(page, await createUser(), "username");
  await page.goto("/genshin/wishes");
  await wishInput(page).setInputFiles(WISH_FILE("wishes-newer.json"));
  await expect(importDone(page)).toBeVisible();
  await page.getByRole("group", { name: "View" }).getByRole("button", { name: "Pull savings" }).click();
  const savings = page.getByRole("region", { name: "Pull savings" });
  const scanFile = savings.locator('input[type="file"]');

  // Another file is refused and changes nothing.
  await scanFile.setInputFiles(WISH_FILE("wishes-newer.json"));
  await expect(savings.getByText("That isn't an Inventory Kamera counts file (genshinData_currency_….json), so nothing changed. Choose that file and try again.")).toBeVisible();
  await expect(savings.getByLabel("Primogems", { exact: true })).toHaveValue("");

  await scanFile.setInputFiles(COUNTS_FILE);
  await expect(savings.getByText(/^Filled from your scan of Dec 14/)).toBeVisible();
  await expect(savings.getByLabel("Primogems", { exact: true })).toHaveValue("14320");
  await expect(savings.getByLabel("Intertwined Fates")).toHaveValue("9");
  await expect(savings.getByLabel("Masterless Starglitter")).toHaveValue("67");
  await expect(savings.getByLabel("Masterless Stardust")).toHaveValue("425");
  await expect(savings.getByText("31 Acquaint Fates from your scan. Acquaint Fates only work on the Standard banner, so they aren't counted.")).toBeVisible();

  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  await savings.getByLabel("Wish by").fill(today);
  await expect(savings.getByText(/^Today you have 111 wishes/)).toBeVisible();
  await expect(savings.getByText("no shop reset before then")).toBeVisible();

  // Typing in a filled count says so, and the new counts are kept with the account.
  await savings.getByLabel("Masterless Starglitter").fill("70");
  await expect(savings.getByText(/then changed by you\.$/)).toBeVisible();
  await expect(savings.getByText(/^Today you have 112 wishes/)).toBeVisible();
  await page.waitForTimeout(1_500);
  await page.reload();
  await page.getByRole("group", { name: "View" }).getByRole("button", { name: "Pull savings" }).click();
  await expect(savings.getByLabel("Masterless Starglitter")).toHaveValue("70");
  await expect(savings.getByLabel("Masterless Stardust")).toHaveValue("425");

  // Inventory Kamera 1.9.0 writes null for a count it couldn't read (picks A and keep from
  // .mockups/unread-counts.html): the rest fill, the unread box keeps its number, dashed, and a line says so.
  const scan = (counts: Record<string, number | null>) => ({
    name: "genshinData_currency_2026_12_15_09_00.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ ...counts, pullsAvailable: null })),
  });
  await scanFile.setInputFiles(
    scan({ primogems: 16_000, intertwinedFate: 5, acquaintFate: null, masterlessStarglitter: null, masterlessStardust: 150 })
  );
  await expect(savings.getByText(/^Filled from your scan of Dec 15/)).toBeVisible();
  await expect(savings.getByText("Your scan couldn't read Masterless Starglitter, so it's left as it was.")).toBeVisible();
  await expect(savings.getByLabel("Primogems", { exact: true })).toHaveValue("16000");
  await expect(savings.getByLabel("Masterless Starglitter")).toHaveValue("70");
  await expect(savings.getByLabel("Masterless Starglitter")).toHaveClass(/border-dashed/);
  await expect(savings.getByLabel("Masterless Stardust")).toHaveValue("150");
  await expect(savings.getByText("Your scan couldn't read Acquaint Fates (Standard banner only, not counted).")).toBeVisible();
  // 100 + 5 + 14 Starglitter = 119.
  await expect(savings.getByText(/^Today you have 119 wishes/)).toBeVisible();
  // Typing the unread count in takes it off the line.
  await savings.getByLabel("Masterless Starglitter").fill("75");
  await expect(savings.getByLabel("Masterless Starglitter")).not.toHaveClass(/border-dashed/);
  await expect(savings.getByText(/couldn't read Masterless Starglitter/)).toHaveCount(0);

  // A file with nothing read changes nothing.
  await scanFile.setInputFiles(
    scan({ primogems: null, intertwinedFate: null, acquaintFate: null, masterlessStarglitter: null, masterlessStardust: null })
  );
  await expect(savings.getByText("That scan didn't read any numbers, so nothing changed. Scan again, or type your numbers in.")).toBeVisible();
  await expect(savings.getByLabel("Primogems", { exact: true })).toHaveValue("16000");
});

test("signed out, the year in review shows the made-up history's years and saves every shape", async ({ page }) => {
  // Phase 7 step 6 (picks 1A, 2A and 4A from .mockups/year-review.html, with four image shapes).
  await page.goto("/genshin/wishes");
  await page.getByRole("link", { name: "Year in review" }).click();
  await expect(page).toHaveURL(/\/genshin\/wishes\/year$/);
  await expect(page.getByText("This is a made-up wish history.")).toBeVisible();
  const years = page.getByRole("group", { name: "Year" }).getByRole("button");
  await expect(years).toHaveCount(3);
  await expect(years.first()).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "2025", exact: true }).click();
  const card = page.locator("[data-year-card]");
  await expect(card).toContainText("2025: year in review");
  await expect(card).toContainText("≈ 157,120 Primogems");
  await expect(card).toContainText("3–3");
  await expect(card).toContainText("Primordial Jade Winged-Spear");
  await expect(card).toContainText("81 wishes without a 5★");
  await expect(card.getByRole("list", { name: /Every 5★ in 2025/ }).getByRole("listitem")).toHaveCount(17);
  await expect(card).toContainText("luckier than about 80% of players");
  await expect(card).toContainText("Best ten-pull");
  await expect(card).toContainText("1× 5★ and 3× 4★ · Character Event · Nov 5");
  await expect(card).toContainText("19 characters new to your wish history · 68 constellations");
  // The test browser is desktop-sized, so Horizontal is picked to start with.
  await expect(page.getByRole("button", { name: /^Horizontal/ })).toHaveAttribute("aria-pressed", "true");
  for (const [shape, file] of [
    ["Vertical", "gacha-savior-2025-in-review-9x16.png"],
    ["Square", "gacha-savior-2025-in-review-1x1.png"],
    ["Tablet", "gacha-savior-2025-in-review-4x3.png"],
    ["Horizontal", "gacha-savior-2025-in-review-16x9.png"],
  ]) {
    await page.getByRole("button", { name: new RegExp(`^${shape}`) }).click();
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Save as image" }).click();
    expect((await download).suggestedFilename()).toBe(file);
  }
});

test("a paimon.moe file and UIGF exports merge into one history", async ({ page }) => {
  await logIn(page, await createUser());
  await page.goto("/genshin/wishes");
  await expect(page.getByText("Import your wish history")).toBeVisible();

  await wishInput(page).setInputFiles(WISH_FILE("wishes-paimon.xlsx"));
  await expect(importDone(page)).toContainText("1,253 wishes added. You now have 1,253 wishes.");

  await wishInput(page).setInputFiles(WISH_FILE("wishes-newer.json"));
  await expect(importDone(page)).toContainText("528 wishes added. 476 were already saved. You now have 1,781 wishes.");

  await wishInput(page).setInputFiles(WISH_FILE("wishes-older.json"));
  await expect(importDone(page)).toContainText("No new wishes. Everything in this file was already saved.");

  // It's saved: a fresh load reads the same history back.
  await page.reload();
  await expect(page.getByText(/1,781 wishes since Jan 1, 2024 · UID 800000001/)).toBeVisible();
  await expect(page.getByText("6 / 90")).toBeVisible();
  await expect(page.getByText("(17, newest first)")).toBeVisible();
  await expect(page.getByRole("main").getByRole("listitem")).toHaveCount(10);
  await expect(page.getByText("Page 1 of 2")).toBeVisible();

  // Wishes per month follows the chosen banner and the range.
  const chart = page.getByRole("region", { name: "Wishes per month" });
  await expect(chart).toContainText("Last 2 years · 1,092 wishes on Character Event");
  await chart.getByRole("button", { name: "All" }).click();
  await expect(chart).toContainText("All time · 1,137 wishes on Character Event");
  await expect(chart.getByRole("button", { name: "Jan 2026: 22 wishes, 5★: Varesa. Show in the history" })).toBeAttached();

  await page.getByRole("button", { name: "Weapon Event" }).click();
  await expect(page.getByText("15 / 80")).toBeVisible();
  await expect(page.getByText("Next 5★")).toHaveCount(0);
  await expect(chart).toContainText("290 wishes on Weapon Event");
});

test("Download saves a UIGF file that imports back with nothing new, asking for the UID when none is saved", async ({ page }) => {
  await logIn(page, await createUser());
  await page.goto("/genshin/wishes");
  await wishInput(page).setInputFiles(WISH_FILE("wishes-paimon.xlsx"));
  await expect(importDone(page)).toBeVisible();

  const open = page.getByRole("button", { name: "Download" });
  await open.click();
  const dialog = page.getByRole("dialog", { name: "Download your wish history" });
  await expect(dialog).toContainText("1,253 wishes, Jan 1, 2024 to Jun 30, 2025");
  const uid = dialog.getByLabel("Your UID");
  await expect(uid).toBeFocused();
  await dialog.getByRole("button", { name: "Download" }).click();
  await expect(uid).toHaveAttribute("aria-invalid", "true");
  await expect(dialog).toContainText("Enter your UID: 9 or 10 digits.");

  await uid.fill("800000001");
  const [download] = await Promise.all([page.waitForEvent("download"), uid.press("Enter")]);
  expect(download.suggestedFilename()).toMatch(/^gacha-savior-wishes-800000001-\d{4}-\d{2}-\d{2}\.json$/);
  await expect(dialog).toHaveCount(0);
  await expect(open).toBeFocused();
  // Nothing was saved by downloading: the UID is asked for, not kept.
  await expect(page.getByText(/1,253 wishes since Jan 1, 2024$/)).toBeVisible();

  const file = JSON.parse(readFileSync(await download.path(), "utf8"));
  expect(file.info.version).toBe("v4.2");
  expect(file.hk4e[0]).toMatchObject({ uid: "800000001", timezone: 8, lang: "en-us" });
  expect(file.hk4e[0].list).toHaveLength(1253);

  await wishInput(page).setInputFiles({ name: "back.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(file)) });
  await expect(importDone(page)).toContainText("No new wishes. Everything in this file was already saved.");
});

test.describe("import errors", () => {
  test.beforeEach(async ({ page }) => {
    await logIn(page, await createUser());
    await page.goto("/genshin/wishes");
  });

  const cases = [
    { name: "a file of another type", file: "notes.txt", text: "hello", message: "Choose a paimon.moe Excel file (.xlsx) or a UIGF wish history file (.json)." },
    { name: "broken JSON", file: "wishes.json", text: '{"info": ', message: "This file couldn't be read. It may be incomplete. Export it again and import the new file." },
    { name: "a GOOD export", file: "export.json", text: '{"format": "GOOD", "version": 2}', message: "This file isn't a UIGF wish history export." },
    { name: "another game's wishes", file: "hsr.json", text: '{"info": {"version": "v4.0"}, "hkrpg": [{"uid": "1", "list": []}]}', message: "This export has no Genshin Impact wishes." },
    { name: "an Excel file that isn't one", file: "fake.xlsx", text: "not really excel", message: "This Excel file couldn't be read." },
  ];
  for (const { name, file, text, message } of cases) {
    test(name, async ({ page }) => {
      await wishInput(page).setInputFiles({ name: file, mimeType: "application/octet-stream", buffer: Buffer.from(text) });
      await expect(importFailed(page)).toContainText(message);
    });
  }

  test("an Excel file over the limit", async ({ page }) => {
    const zip = Buffer.alloc(22);
    zip.writeUInt32LE(0x06054b50, 0);
    zip.writeUInt16LE(1001, 10);
    await wishInput(page).setInputFiles({ name: "too-many.xlsx", mimeType: "application/octet-stream", buffer: zip });
    await expect(importFailed(page)).toContainText("This Excel file is too large for a wish history export.");
  });
});

test("deleting the upload keeps the wish history, which Profile deletes on its own", async ({ page }) => {
  await logIn(page, await createUser());
  await uploadSample(page);
  await page.goto("/genshin/wishes");
  await wishInput(page).setInputFiles(WISH_FILE("wishes-newer.json"));
  await expect(importDone(page)).toBeVisible();

  await page.goto("/profile");
  const panel = page.getByRole("region", { name: "Delete data" });
  await panel.getByRole("button", { name: "Delete upload" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete upload" }).click();
  await expect(panel.getByRole("status")).toHaveText("Your upload was deleted.");
  await expect(panel.getByRole("button", { name: "Delete wish history" })).toBeVisible();

  await page.goto("/genshin/wishes");
  await expect(page.getByText(/1,004 wishes since/)).toBeVisible();

  await page.goto("/profile");
  await panel.getByRole("button", { name: "Delete wish history" }).click();
  await expect(page.getByRole("dialog")).toContainText("This removes all 1,004 saved wishes and your Pull savings numbers.");
  await page.getByRole("dialog").getByRole("button", { name: "Delete wish history" }).click();
  await expect(panel.getByRole("status")).toHaveText("Your wish history was deleted.");
  await expect(panel.getByRole("button", { name: "Delete wish history" })).toHaveCount(0);

  await page.goto("/genshin/wishes");
  await expect(page.getByText("Import your wish history")).toBeVisible();
});

test("a file with two accounts asks which, and another UID is refused", async ({ page }) => {
  await logIn(page, await createUser());
  await page.goto("/genshin/wishes");
  await wishInput(page).setInputFiles(WISH_FILE("wishes-newer.json"));
  await expect(importDone(page)).toBeVisible();

  const file = JSON.parse(readFileSync(WISH_FILE("wishes-newer.json"), "utf8"));
  const other = file.hk4e[0].list.slice(0, 212).map((p: { id: string }, i: number) => ({ ...p, id: String(BigInt("1900000000000000000") + BigInt(i)) }));
  file.hk4e.push({ uid: "600000003", timezone: 8, lang: "en-us", list: other });
  await wishInput(page).setInputFiles({ name: "two.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(file)) });

  const dialog = page.getByRole("dialog", { name: "Choose an account" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("radio", { name: /UID 800000001/ })).toBeChecked();
  await dialog.getByRole("radio", { name: /UID 600000003/ }).check();
  await dialog.getByRole("button", { name: "Import" }).click();
  await expect(importFailed(page)).toContainText("This file is for UID 600000003, but your saved wish history is for UID 800000001.");
});
