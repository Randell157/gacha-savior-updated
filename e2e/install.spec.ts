import { expect, test } from "@playwright/test";
import { createUser, logIn } from "./helpers";

const IPHONE_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";

test.describe("installable app", () => {
  test("serves the web app manifest, PNG icons, and theme color metadata when signed out", async ({ page, request }) => {
    const manifestRes = await request.get("/manifest.webmanifest");
    expect(manifestRes.status()).toBe(200);
    const manifest = await manifestRes.json();
    expect(manifest.name).toBe("Gacha Savior");
    expect(manifest.short_name).toBe("Gacha Savior");
    expect(manifest.start_url).toBe("/");
    expect(manifest.display).toBe("standalone");
    expect(manifest.background_color).toBe("#13111a");
    expect(manifest.theme_color).toBe("#0c0a10");
    expect(manifest.icons).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" }),
        expect.objectContaining({ src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" }),
        expect.objectContaining({
          src: "/icons/icon-512-maskable.png",
          sizes: "512x512",
          type: "image/png",
          purpose: "maskable",
        }),
      ])
    );

    for (const icon of manifest.icons as { src: string }[]) {
      const iconRes = await request.get(icon.src);
      expect(iconRes.status(), icon.src).toBe(200);
      expect(iconRes.headers()["content-type"], icon.src).toContain("image/png");
    }

    await page.goto("/");
    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute("href", "/manifest.webmanifest");
    const appleIconHref = await page.locator('link[rel="apple-touch-icon"]').getAttribute("href");
    expect(appleIconHref).toBeTruthy();
    const appleIconRes = await request.get(appleIconHref!);
    expect(appleIconRes.status()).toBe(200);
    expect(appleIconRes.headers()["content-type"]).toContain("image/png");

    await expect(page.locator('meta[name="theme-color"][media="(prefers-color-scheme: light)"]')).toHaveAttribute(
      "content",
      "#2a2218"
    );
    await expect(page.locator('meta[name="theme-color"][media="(prefers-color-scheme: dark)"]')).toHaveAttribute(
      "content",
      "#0c0a10"
    );
    await expect(page.locator("header").getByRole("button", { name: "Install app" })).toHaveCount(0);
  });

  test("shows Install app above Log out on beforeinstallprompt and hides when unsupported or accepted", async ({ page }) => {
    const user = await createUser("install");
    await logIn(page, user);
    await page.goto("/dashboard");
    // The menu is drawn anew when the page takes over from its loading shape.
    await expect(page.getByText(`Hello, ${user.username}!`)).toBeVisible();

    const accountButton = page.locator("header").getByRole("button", { name: new RegExp(user.username) });
    await accountButton.click();
    await expect(page.getByRole("menu")).toBeVisible();
    await expect(page.getByRole("menuitem", { name: "Install app" })).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("menu")).toHaveCount(0);

    // Dispatch a synthetic beforeinstallprompt that resolves dismissed first.
    await page.evaluate(() => {
      const w = window as typeof window & { __installCalls: number };
      w.__installCalls = 0;
      const event = new Event("beforeinstallprompt", { cancelable: true }) as Event & {
        platforms: string[];
        userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
        prompt: () => Promise<void>;
      };
      event.platforms = ["web"];
      event.prompt = async () => {
        w.__installCalls += 1;
      };
      event.userChoice = Promise.resolve({ outcome: "dismissed", platform: "web" });
      window.dispatchEvent(event);
    });

    await accountButton.click();
    const menuItems = page.getByRole("menuitem");
    await expect(page.getByRole("menuitem", { name: "Install app" })).toBeVisible();
    const labels = await menuItems.allInnerTexts();
    const installIdx = labels.findIndex((t) => t.trim() === "Install app");
    const logoutIdx = labels.findIndex((t) => t.trim() === "Log out");
    expect(installIdx).toBeGreaterThan(-1);
    expect(logoutIdx).toBe(installIdx + 1);

    const installItem = page.getByRole("menuitem", { name: "Install app" });
    await expect(installItem).not.toHaveAttribute("aria-haspopup");
    await expect(installItem).not.toHaveAttribute("aria-expanded");
    await installItem.click();
    await expect(page.getByRole("menu")).toHaveCount(0);
    await expect.poll(() => page.evaluate(() => (window as typeof window & { __installCalls: number }).__installCalls)).toBe(1);

    // After dismissal, the consumed prompt hides the item until the browser fires a fresh one.
    await accountButton.click();
    await expect(page.getByRole("menu")).toBeVisible();
    await expect(page.getByRole("menuitem", { name: "Install app" })).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("menu")).toHaveCount(0);

    // A fresh prompt that resolves accepted (plus appinstalled) hides it permanently.
    await page.evaluate(() => {
      const event = new Event("beforeinstallprompt", { cancelable: true }) as Event & {
        platforms: string[];
        userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
        prompt: () => Promise<void>;
      };
      event.platforms = ["web"];
      event.prompt = async () => {};
      event.userChoice = Promise.resolve({ outcome: "accepted", platform: "web" });
      window.dispatchEvent(event);
    });

    await accountButton.click();
    await page.getByRole("menuitem", { name: "Install app" }).click();
    await expect(page.getByRole("menu")).toHaveCount(0);
    await page.evaluate(() => window.dispatchEvent(new Event("appinstalled")));
    await accountButton.click();
    await expect(page.getByRole("menu")).toBeVisible();
    await expect(page.getByRole("menuitem", { name: "Install app" })).toHaveCount(0);
  });

  test("opens the Add to Home Screen dialog on iPhone and hides it in standalone mode", async ({ browser }) => {
    const iosContext = await browser.newContext({
      userAgent: IPHONE_UA,
      viewport: { width: 375, height: 812 },
    });
    const page = await iosContext.newPage();
    try {
      const user = await createUser("installios");
      await logIn(page, user);
      await page.goto("/dashboard");
      // The menu is drawn anew when the page takes over from its loading shape.
      await expect(page.getByText(`Hello, ${user.username}!`)).toBeVisible();

      const accountButton = page.locator("header").getByRole("button", { name: new RegExp(user.username) });
      await accountButton.click();
      const installItem = page.getByRole("menuitem", { name: "Install app" });
      await expect(installItem).toHaveAttribute("aria-haspopup", "dialog");
      await expect(installItem).not.toHaveAttribute("aria-expanded");
      await installItem.click();

      const dialog = page.getByRole("dialog", { name: "Add to Home Screen" });
      await expect(dialog).toBeVisible();
      await expect(dialog.getByText("Unofficial fan project, not affiliated with HoYoverse.")).toBeVisible();
      await expect(dialog.getByText(/in Safari’s toolbar\./)).toBeVisible();
      await expect(dialog.getByText(/Scroll down and tap/)).toBeVisible();
      await expect(dialog.getByText(/in the top-right corner\./)).toBeVisible();
      await expect(dialog.getByText(/Tap the new GS icon on your Home Screen/)).toBeVisible();
      await expect(dialog.getByText(/Using another browser on iPhone or iPad\?/)).toBeVisible();

      await page.keyboard.press("Escape");
      await expect(dialog).toHaveCount(0);
      await expect(accountButton).toBeFocused();

      await accountButton.click();
      await page.getByRole("menuitem", { name: "Install app" }).click();
      await expect(dialog).toBeVisible();
      await dialog.getByRole("button", { name: "Got it" }).click();
      await expect(dialog).toHaveCount(0);
      await expect(accountButton).toBeFocused();
    } finally {
      await iosContext.close();
    }

    const standaloneContext = await browser.newContext({
      userAgent: IPHONE_UA,
      viewport: { width: 375, height: 812 },
    });
    await standaloneContext.addInitScript(() => {
      const original = window.matchMedia.bind(window);
      window.matchMedia = (query: string) => {
        if (query === "(display-mode: standalone)") {
          return {
            matches: true,
            media: query,
            onchange: null,
            addListener() {},
            removeListener() {},
            addEventListener() {},
            removeEventListener() {},
            dispatchEvent: () => false,
          } as MediaQueryList;
        }
        return original(query);
      };
    });
    const standalonePage = await standaloneContext.newPage();
    try {
      const user = await createUser("installstandalone");
      await logIn(standalonePage, user);
      await standalonePage.goto("/dashboard");
      await expect(standalonePage.getByText(`Hello, ${user.username}!`)).toBeVisible();
      await standalonePage.locator("header").getByRole("button", { name: new RegExp(user.username) }).click();
      await expect(standalonePage.getByRole("menu")).toBeVisible();
      await expect(standalonePage.getByRole("menuitem", { name: "Install app" })).toHaveCount(0);
    } finally {
      await standaloneContext.close();
    }
  });

  test("reaches the landing page via the header logo after logging out", async ({ page }) => {
    const user = await createUser("installlogout");
    await logIn(page, user);
    await page.goto("/dashboard");
    // The menu is drawn anew when the page takes over from its loading shape.
    await expect(page.getByText(`Hello, ${user.username}!`)).toBeVisible();

    await page.locator("header").getByRole("button", { name: new RegExp(user.username) }).click();
    await page.getByRole("menuitem", { name: "Log out" }).click();
    await expect(page).toHaveURL(/\/login$/);

    await page.locator("header").getByRole("link", { name: /Gacha Savior/ }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("heading", { level: 1, name: "Which of your characters did you actually build?" })).toBeVisible();
  });
});
