import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { bannerText, returnPath, uploadDay, type BannerSituation } from "./offline.ts";

const now = new Date(2026, 11, 21, 12);

describe("uploadDay", () => {
  it("leaves this year out and names another", () => {
    assert.equal(uploadDay(new Date(2026, 11, 18, 21, 14), now), "Dec 18");
    assert.equal(uploadDay(new Date(2025, 0, 3), now), "Jan 3, 2025");
  });
});

describe("bannerText", () => {
  const offline: BannerSituation = {
    connection: "offline",
    path: "/genshin",
    signedIn: true,
    finishingSignup: false,
    loading: false,
    uploadedAt: new Date(2026, 11, 18),
    now,
  };
  const words = (change: Partial<BannerSituation>) => {
    const text = bannerText({ ...offline, ...change });
    return text && text.lead + text.rest;
  };

  it("says nothing online, or while it isn't known who's signed in", () => {
    assert.equal(words({ connection: "online" }), null);
    assert.equal(words({ loading: true }), null);
  });

  it("names the upload's day", () => {
    assert.equal(words({}), "You're offline — showing your Dec 18 upload. Edits and uploads need a connection.");
    assert.equal(bannerText(offline)?.lead, "You're offline");
  });

  it("leaves the day out with no upload, on /offline and on a public profile", () => {
    const general = "You're offline — edits and uploads need a connection.";
    assert.equal(words({ uploadedAt: null }), general);
    assert.equal(words({ path: "/offline" }), general);
    assert.equal(words({ path: "/offline", signedIn: false, uploadedAt: null }), general);
    assert.equal(words({ path: "/u/someone" }), general);
  });

  it("speaks to signed-out visitors", () => {
    const signedOut = { signedIn: false, uploadedAt: null };
    assert.equal(words({ ...signedOut, path: "/about" }), "You're offline — pages you've already visited still open.");
    assert.equal(words({ ...signedOut, path: "/login" }), "You're offline — logging in needs a connection.");
    assert.equal(words({ ...signedOut, path: "/create-account" }), "You're offline — creating an account needs a connection.");
    assert.equal(words({ ...signedOut, path: "/forgot-password" }), "You're offline — resetting your password needs a connection.");
  });

  it("says what a cut-off sign-up needs", () => {
    assert.equal(words({ finishingSignup: true, uploadedAt: null }), "You're offline — finishing sign-up needs a connection.");
  });

  it("says when the connection is back, even while the data reloads", () => {
    assert.equal(words({ connection: "back", loading: true }), "You're back online.");
  });
});

describe("returnPath", () => {
  const origin = "https://site.example";
  const back = (from: string) => returnPath(`?from=${encodeURIComponent(from)}`, origin);

  it("goes back to a page of this site, with its query", () => {
    assert.equal(back("/genshin/characters/Hu%20Tao?tab=1"), "/genshin/characters/Hu%20Tao?tab=1");
  });

  it("goes home without a page, or from /offline itself", () => {
    assert.equal(returnPath("", origin), "/");
    assert.equal(back("/offline?from=/offline"), "/");
  });

  it("never leaves the site", () => {
    for (const from of [
      "https://evil.example/",
      "//evil.example/x",
      "/\\evil.example",
      "javascript:alert(1)",
      "/\t/evil.example",
      "/..//evil.example",
      "/.//evil.example",
      "/%2e%2e//evil.example",
      "/a/..//evil.example",
      "/..\\\\evil.example",
    ]) {
      assert.equal(back(from), "/", from);
    }
  });
});
