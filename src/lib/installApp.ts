// Pure platform and installability helpers for the "Install app" menu item.
// Kept free of @/ imports and DOM globals so Node's built-in test runner can import it directly.

export type InstallMode = "prompt" | "ios" | "hidden";

export type PlatformSignals = {
  userAgent: string;
  platform?: string;
  maxTouchPoints?: number;
};

export type StandaloneSignals = {
  displayModeStandalone: boolean;
  navigatorStandalone?: boolean;
};

export type InstallSignals = {
  standalone: boolean;
  installed: boolean;
  hasDeferredPrompt: boolean;
  isIos: boolean;
};

/** True when the site is already running as an installed standalone app window. */
export function isStandaloneApp(signals: StandaloneSignals): boolean {
  return Boolean(signals.displayModeStandalone || signals.navigatorStandalone);
}

/**
 * True on iPhone, iPad, or iPod touch in any browser (Safari, Chrome CriOS, Firefox FxiOS, Edge EdgiOS),
 * including iPadOS 13+ reporting a Macintosh user agent with multi-touch support.
 */
export function isIosDevice({ userAgent, platform = "", maxTouchPoints = 0 }: PlatformSignals): boolean {
  if (!userAgent) return false;
  // Legacy Windows Phone UAs intentionally included "iPhone" for compatibility.
  if (/Windows Phone|IEMobile/i.test(userAgent)) return false;
  if (/\b(iPhone|iPad|iPod)\b/i.test(userAgent)) return true;
  return (/Macintosh/i.test(userAgent) || platform === "MacIntel") && maxTouchPoints > 1;
}

/** Determines whether the account menu shows a native install trigger, the iOS how-to, or nothing. */
export function getInstallMode(signals: InstallSignals): InstallMode {
  if (signals.standalone || signals.installed) return "hidden";
  if (signals.hasDeferredPrompt) return "prompt";
  if (signals.isIos) return "ios";
  return "hidden";
}
