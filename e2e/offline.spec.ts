import { expect, test } from "@playwright/test";
import { createUser, firestoreAs, logIn, uploadSample } from "./helpers";

// Offline, read-only. These run on the dev server, where the service worker is
// never registered (it's for production builds), so they cover what the pages do
// when the connection goes; src/lib/sw.test.ts covers the worker itself.

const banner = "[data-offline-banner]";

test.describe("offline", () => {
  test("serves the service worker unsaved, and allows it in the security policy", async ({ request }) => {
    const res = await request.get("/sw.js?v=test");
    expect(res.status()).toBe(200);
    expect(res.headers()["cache-control"]).toBe("no-cache");
    expect(res.headers()["content-security-policy"]).toContain("worker-src 'self'");
  });

  test("the offline page says so, and leaves by itself once there's a connection", async ({ page, context }) => {
    // Already back when it opens: straight to the page it stands in for.
    await page.goto("/offline?from=%2Fabout");
    await expect(page).toHaveURL(/\/about$/);

    await page.goto("/offline");
    await expect(page.getByRole("heading", { name: "This page isn't saved yet" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Go to Your games" })).toHaveCount(0);
    await context.setOffline(true);
    await expect(page.locator(banner)).toHaveText("You're offline. Edits and uploads need a connection.");
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(page.getByText("Still offline. Try again in a moment.")).toBeVisible();
    await context.setOffline(false);
    await expect(page).toHaveURL(/localhost:\d+\/$/);
  });

  test("Log in is read-only offline, with its links still working", async ({ page, context }) => {
    await page.goto("/login");
    await context.setOffline(true);
    await expect(page.locator(banner)).toHaveText("You're offline. Logging in needs a connection.");
    const submit = page.locator("main button[type=submit]");
    await expect(submit).toHaveAttribute("aria-disabled", "true");
    await expect(submit).toHaveAccessibleDescription("You're offline. This needs a connection.");
    await expect(page.locator("#identifier")).toHaveAttribute("readonly", "");
    await expect(page.getByRole("link", { name: "Forgot password?" })).toBeVisible();
    await context.setOffline(false);
    await expect(page.locator(banner)).toHaveText("You're back online.");
    await expect(page.locator("#identifier")).not.toHaveAttribute("readonly", "");
    await expect(page.locator(banner)).toHaveCount(0);
  });

  test("switches saving off, keeps typed text, and loads the newest data when the connection is back", async ({ page, context }) => {
    const user = await createUser("offline");
    await logIn(page, user);
    await uploadSample(page);
    await context.setOffline(true);
    await expect(page.locator(banner)).toHaveText(
      /^You're offline\. Showing your [A-Z][a-z]{2} \d{1,2} upload\. Edits and uploads need a connection\.$/
    );
    await expect(page.getByRole("button", { name: "Upload new export" })).toHaveAttribute("aria-disabled", "true");
    await expect(page.getByRole("button", { name: "Download spreadsheet" })).toBeEnabled();
    await context.setOffline(false);

    await page.goto("/genshin/characters/Furina");
    await page.getByRole("button", { name: "Add a note or tags" }).click();
    await page.getByLabel("Note", { exact: true }).fill("Needs a goblet");
    await context.setOffline(true);
    const save = page.getByRole("button", { name: "Save", exact: true });
    await expect(save).toHaveAttribute("aria-disabled", "true");
    await expect(save).toHaveAccessibleDescription(
      "You're offline. Your text stays here until you reconnect, as long as you keep this page open."
    );
    const star = page.getByRole("button", { name: "Favorite Furina" });
    await star.click({ force: true });
    await expect(star).toHaveAttribute("aria-pressed", "false");

    // Changed somewhere else meanwhile.
    const path = `users/${user.uid}/games/genshin?updateMask.fieldPaths=travelerElement`;
    expect((await firestoreAs("owner", path, "PATCH", { travelerElement: "Geo" })).ok).toBe(true);
    await context.setOffline(false);
    await expect(page.getByLabel("Note", { exact: true })).toHaveValue("Needs a goblet");
    await save.click();
    await expect(page.getByRole("button", { name: "Edit note and tags" })).toBeVisible();
    await page.getByRole("link", { name: "Characters", exact: true }).first().click();
    await page.locator('a[href="/genshin/characters/Traveler"]').first().click();
    await expect(page.getByLabel("Your Traveler's element")).toContainText("Geo");
  });

  test("logging out leaves none of the account's data in the browser, in any open tab", async ({ page, context }) => {
    const user = await createUser("wipe");
    await logIn(page, user);
    await uploadSample(page);
    // How many of the account's documents Firestore keeps in this browser.
    const saved = (of: typeof page) =>
      of.evaluate(async (uid) => {
        let found = 0;
        for (const { name } of await indexedDB.databases()) {
          if (!name?.startsWith("firestore/")) continue;
          const db = await new Promise<IDBDatabase>((resolve, reject) => {
            const request = indexedDB.open(name);
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
          });
          for (const store of [...db.objectStoreNames].filter((s) => s.startsWith("remoteDocuments"))) {
            const rows = await new Promise<unknown[]>((resolve) => {
              const request = db.transaction(store).objectStore(store).getAll();
              request.onsuccess = () => resolve(request.result);
            });
            found += rows.filter((row) => JSON.stringify(row).includes(uid)).length;
          }
          db.close();
        }
        return found;
      }, user.uid);
    expect(await saved(page)).toBeGreaterThan(0);

    const other = await context.newPage();
    await other.goto("/dashboard");
    await expect(other.getByText(`Hello, ${user.username}!`)).toBeVisible();

    // A slow log out says so, and can't be closed: hold the first thing it waits on.
    await page.evaluate(() => {
      const keys = caches.keys.bind(caches);
      caches.keys = async () => {
        await new Promise((resolve) => setTimeout(resolve, 2000));
        return keys();
      };
    });
    await page.locator("header").getByRole("button", { name: new RegExp(user.username) }).click();
    await page.getByRole("menuitem", { name: "Log out" }).click();
    const wait = page.getByRole("dialog", { name: "Logging out…" });
    await expect(wait).toHaveCSS("opacity", "1");
    await page.keyboard.press("Escape");
    await expect(wait).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
    await expect(wait).toHaveCount(0);
    await expect(other).toHaveURL(/\/login$/);
    expect(await saved(page)).toBe(0);

    // Firestore works again after the wipe.
    await logIn(page, user);
    await page.goto("/genshin");
    await expect(page.getByText("Last uploaded")).toBeVisible();
  });

  test("asks before logging out offline", async ({ page, context }) => {
    const user = await createUser("offlineout");
    await logIn(page, user);
    await context.setOffline(true);
    const account = page.locator("header").getByRole("button", { name: new RegExp(user.username) });
    await account.click();
    await page.getByRole("menuitem", { name: "Log out" }).click();
    const dialog = page.getByRole("dialog", { name: "Log out while offline?" });
    await expect(dialog).toContainText(
      "You won't be able to log back in or see your saved data until you reconnect. Changes that haven't been saved yet will be lost."
    );
    await dialog.getByRole("button", { name: "Stay logged in" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(account).toBeFocused();
    await expect(page.getByText(`Hello, ${user.username}!`)).toBeVisible();
  });
});
