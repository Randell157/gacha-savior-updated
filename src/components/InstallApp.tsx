"use client";

import { useSyncExternalStore } from "react";
import Image from "next/image";
import { Share, SquarePlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { getInstallMode, isIosDevice, isStandaloneApp, type InstallMode } from "@/lib/installApp";

/** Non-standard Chromium event fired when the site meets browser installability criteria. */
interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
  prompt(): Promise<void> | void;
}

/** Shared slots filled by the pre-hydration <head> capture script in src/app/layout.tsx. */
type InstallWindow = Window & {
  __gsInstallHooked?: boolean;
  __gsInstallPrompt?: BeforeInstallPromptEvent | null;
  __gsInstalled?: boolean;
  __gsInstallNotify?: (() => void) | null;
};

const DEFAULT_HOST = "gacha-savior-updated.vercel.app";

let attached = false;
let attachedFallback = false;
let standaloneQuery: MediaQueryList | null = null;
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((listener) => listener());
}

function onBeforeInstallPrompt(event: Event) {
  event.preventDefault();
  const w = window as InstallWindow;
  w.__gsInstallPrompt = event as BeforeInstallPromptEvent;
  w.__gsInstalled = false;
  notify();
}

function onAppInstalled() {
  const w = window as InstallWindow;
  w.__gsInstallPrompt = null;
  w.__gsInstalled = true;
  notify();
}

function onDisplayModeChange() {
  notify();
}

function attachListeners() {
  if (attached || typeof window === "undefined") return;
  attached = true;
  const w = window as InstallWindow;
  w.__gsInstallNotify = notify;
  if (!w.__gsInstallHooked) {
    attachedFallback = true;
    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    window.addEventListener("appinstalled", onAppInstalled);
  }
  if (typeof window.matchMedia === "function") {
    standaloneQuery = window.matchMedia("(display-mode: standalone)");
    standaloneQuery.addEventListener?.("change", onDisplayModeChange);
  }
}

function detachListeners() {
  if (!attached || typeof window === "undefined") return;
  attached = false;
  const w = window as InstallWindow;
  w.__gsInstallNotify = null;
  if (attachedFallback) {
    attachedFallback = false;
    window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    window.removeEventListener("appinstalled", onAppInstalled);
  }
  standaloneQuery?.removeEventListener?.("change", onDisplayModeChange);
  standaloneQuery = null;
}

function subscribeInstall(listener: () => void) {
  if (listeners.size === 0) attachListeners();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) detachListeners();
  };
}

function readInstallMode(): InstallMode {
  if (typeof window === "undefined") return "hidden";
  const w = window as InstallWindow;
  const nav = navigator as Navigator & { standalone?: boolean };
  const displayModeStandalone =
    typeof window.matchMedia === "function" && window.matchMedia("(display-mode: standalone)").matches;
  return getInstallMode({
    standalone: isStandaloneApp({ displayModeStandalone, navigatorStandalone: nav.standalone }),
    installed: Boolean(w.__gsInstalled),
    hasDeferredPrompt: Boolean(w.__gsInstallPrompt),
    isIos: isIosDevice({
      userAgent: nav.userAgent ?? "",
      platform: nav.platform ?? "",
      maxTouchPoints: nav.maxTouchPoints ?? 0,
    }),
  });
}

/**
 * Current installability mode for the account menu's "Install app" item.
 * Reads external browser events and platform signals via useSyncExternalStore so it stays hydration-safe.
 */
export function useInstallMode(): InstallMode {
  return useSyncExternalStore(subscribeInstall, readInstallMode, () => "hidden");
}

/**
 * Mounted once in RootLayout so display-mode listeners and window notifications stay active across
 * client-side navigations and before sign-in (Header remounts on every page).
 */
export function InstallAppListener() {
  useInstallMode();
  return null;
}

/** Triggers the deferred Chromium install prompt synchronously inside the user gesture. */
export async function triggerInstallPrompt(): Promise<"accepted" | "dismissed" | null> {
  if (typeof window === "undefined") return null;
  const w = window as InstallWindow;
  const event = w.__gsInstallPrompt ?? null;
  if (!event) return null;
  w.__gsInstallPrompt = null;
  try {
    // Call prompt() synchronously while the click user activation is still live.
    const pending = event.prompt();
    notify();
    await pending;
    const choice = await event.userChoice;
    if (choice.outcome === "accepted") {
      w.__gsInstalled = true;
      notify();
    }
    return choice.outcome;
  } catch {
    notify();
    return null;
  }
}

const noopSubscribe = () => () => {};

function usePageHost(): string {
  return useSyncExternalStore(
    noopSubscribe,
    () => window.location.host || DEFAULT_HOST,
    () => DEFAULT_HOST
  );
}

function StepNumber({ n }: { n: number }) {
  return (
    <span
      aria-hidden="true"
      className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-sm border border-line bg-background font-display text-xs font-semibold text-gold"
    >
      {n}
    </span>
  );
}

function InlineBadge({ children }: { children: React.ReactNode }) {
  return (
    <span
      aria-hidden="true"
      className="mx-0.5 inline-flex h-6 w-6 items-center justify-center rounded-sm border border-line bg-background align-middle text-gold"
    >
      {children}
    </span>
  );
}

/** Centered Codex dialog showing iPhone/iPad visitors how to add Gacha Savior to their Home Screen. */
export function InstallAppDialog({
  open,
  onOpenChange,
  onCloseFocus,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCloseFocus?: () => void;
}) {
  const host = usePageHost();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-h-[90vh] max-w-[calc(100%-2rem)] overflow-y-auto sm:max-w-md"
        onCloseAutoFocus={
          onCloseFocus
            ? (event) => {
                event.preventDefault();
                onCloseFocus();
              }
            : undefined
        }
      >
        <DialogHeader className="pr-8 text-left">
          <DialogTitle className="font-display text-lg font-semibold leading-tight tracking-[0.03em] text-foreground">
            Add to Home Screen
          </DialogTitle>
          <DialogDescription className="sr-only">
            How to add Gacha Savior to your iPhone or iPad Home Screen.
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center gap-3 border-b border-line/45 pb-3">
          <Image
            src="/icons/icon-192.png"
            alt=""
            width={48}
            height={48}
            className="h-12 w-12 shrink-0 rounded-xl border border-line/60 shadow-sm"
          />
          <div className="min-w-0">
            <p className="font-display text-base font-semibold leading-tight text-foreground">Gacha Savior</p>
            <p className="truncate text-xs text-muted-foreground">{host}</p>
            <p className="mt-0.5 text-xs text-muted-foreground text-pretty">
              Unofficial fan project, not affiliated with HoYoverse.
            </p>
          </div>
        </div>

        <ol className="space-y-3 text-sm leading-relaxed text-ink-2">
          <li className="flex items-start gap-2.5">
            <StepNumber n={1} />
            <span>
              Tap{" "}
              <span className="whitespace-nowrap">
                <strong className="text-foreground">Share</strong>{" "}
                <InlineBadge>
                  <Share className="h-4 w-4 shrink-0" aria-hidden="true" />
                </InlineBadge>
              </span>{" "}
              in Safari’s toolbar.
            </span>
          </li>
          <li className="flex items-start gap-2.5">
            <StepNumber n={2} />
            <span>
              Scroll down and tap <strong className="text-foreground">Add to Home</strong>{" "}
              <span className="whitespace-nowrap">
                <strong className="text-foreground">Screen</strong>{" "}
                <InlineBadge>
                  <SquarePlus className="h-4 w-4 shrink-0" aria-hidden="true" />
                </InlineBadge>
                .
              </span>
            </span>
          </li>
          <li className="flex items-start gap-2.5">
            <StepNumber n={3} />
            <span>
              Tap <strong className="text-foreground">Add</strong> in the top-right corner.
            </span>
          </li>
        </ol>

        <p className="text-xs leading-relaxed text-ink-2 text-pretty">
          Open the new <strong className="text-foreground">GS</strong> icon on your Home Screen to launch Gacha Savior
          in its own window.
        </p>
        <p className="text-xs leading-relaxed text-muted-foreground text-pretty">
          Using another browser on iPhone or iPad? Open this page in Safari if you don’t see Add to Home Screen.
        </p>

        <DialogFooter>
          <Button type="button" onClick={() => onOpenChange(false)} className="min-h-11 sm:min-h-10">
            Got it
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
