import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getInstallMode, isIosDevice, isStandaloneApp } from "./installApp.ts";

describe("isStandaloneApp", () => {
  it("returns false when neither standalone signal is set", () => {
    assert.equal(isStandaloneApp({ displayModeStandalone: false }), false);
    assert.equal(isStandaloneApp({ displayModeStandalone: false, navigatorStandalone: false }), false);
  });

  it("returns true when display-mode standalone matches", () => {
    assert.equal(isStandaloneApp({ displayModeStandalone: true, navigatorStandalone: false }), true);
  });

  it("returns true when iOS navigator.standalone is true", () => {
    assert.equal(isStandaloneApp({ displayModeStandalone: false, navigatorStandalone: true }), true);
  });

  it("returns true when both signals are true", () => {
    assert.equal(isStandaloneApp({ displayModeStandalone: true, navigatorStandalone: true }), true);
  });
});

describe("isIosDevice", () => {
  it("matches iPhone across Safari, Chrome, Firefox, and Edge", () => {
    const uas = [
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1",
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/132.0 Mobile/15E148 Safari/604.1",
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) EdgiOS/131.0.2903.72 Mobile/15E148 Safari/604.1",
    ];
    for (const userAgent of uas) {
      assert.equal(isIosDevice({ userAgent, platform: "iPhone", maxTouchPoints: 5 }), true, userAgent);
    }
  });

  it("matches classic iPad and iPod touch user agents", () => {
    assert.equal(
      isIosDevice({
        userAgent: "Mozilla/5.0 (iPad; CPU OS 12_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148",
      }),
      true
    );
    assert.equal(
      isIosDevice({
        userAgent: "Mozilla/5.0 (iPod touch; CPU iPhone OS 15_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148",
      }),
      true
    );
  });

  it("matches iPadOS 13+ reporting Macintosh with touch points", () => {
    assert.equal(
      isIosDevice({
        userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15",
        platform: "MacIntel",
        maxTouchPoints: 5,
      }),
      true
    );
    assert.equal(
      isIosDevice({
        userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15",
        maxTouchPoints: 5,
      }),
      true
    );
  });

  it("rejects macOS desktop, Windows touchscreen laptops, Android, desktop browsers, Windows Phone, and empty UA", () => {
    assert.equal(
      isIosDevice({
        userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        platform: "MacIntel",
        maxTouchPoints: 0,
      }),
      false
    );
    assert.equal(
      isIosDevice({
        userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        platform: "Win32",
        maxTouchPoints: 10,
      }),
      false
    );
    assert.equal(
      isIosDevice({
        userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
        platform: "Linux armv8l",
        maxTouchPoints: 5,
      }),
      false
    );
    assert.equal(
      isIosDevice({
        userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:132.0) Gecko/20100101 Firefox/132.0",
        platform: "Win32",
        maxTouchPoints: 0,
      }),
      false
    );
    assert.equal(
      isIosDevice({
        userAgent: "Mozilla/5.0 (Windows Phone 10.0; Android 6.0.1; Microsoft; Lumia 950) AppleWebKit/537.36 Mobile Safari/537.36 like iPhone OS 9_0",
        platform: "Win32",
        maxTouchPoints: 5,
      }),
      false
    );
    assert.equal(isIosDevice({ userAgent: "" }), false);
  });
});

describe("getInstallMode", () => {
  it("returns prompt when a deferred install prompt is available on desktop or Android", () => {
    assert.equal(
      getInstallMode({ standalone: false, installed: false, hasDeferredPrompt: true, isIos: false }),
      "prompt"
    );
  });

  it("returns ios on iOS/iPadOS without a deferred prompt", () => {
    assert.equal(
      getInstallMode({ standalone: false, installed: false, hasDeferredPrompt: false, isIos: true }),
      "ios"
    );
  });

  it("prefers prompt over ios if both are true", () => {
    assert.equal(
      getInstallMode({ standalone: false, installed: false, hasDeferredPrompt: true, isIos: true }),
      "prompt"
    );
  });

  it("returns hidden when already standalone, even with prompt or iOS", () => {
    assert.equal(
      getInstallMode({ standalone: true, installed: false, hasDeferredPrompt: true, isIos: false }),
      "hidden"
    );
    assert.equal(
      getInstallMode({ standalone: true, installed: false, hasDeferredPrompt: false, isIos: true }),
      "hidden"
    );
  });

  it("returns hidden when installed is true, even with prompt or iOS", () => {
    assert.equal(
      getInstallMode({ standalone: false, installed: true, hasDeferredPrompt: true, isIos: false }),
      "hidden"
    );
    assert.equal(
      getInstallMode({ standalone: false, installed: true, hasDeferredPrompt: false, isIos: true }),
      "hidden"
    );
  });

  it("returns hidden on unsupported browsers without a deferred prompt", () => {
    assert.equal(
      getInstallMode({ standalone: false, installed: false, hasDeferredPrompt: false, isIos: false }),
      "hidden"
    );
  });
});
