"use client";

import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { LoaderCircle } from "lucide-react";
import { endSession } from "@/lib/endSession";
import { useOffline } from "@/hooks/useConnection";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

/** Longer than a tab waits for another one's log out (10 seconds, `followOtherTabs`). */
const GIVE_UP_AFTER = 15_000;

/** Whether a log out is running. Kept outside the components, for `LoggingOut` in the root layout. */
let leaving = false;
const listeners = new Set<() => void>();

function setLeaving(next: boolean) {
  leaving = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/**
 * Logging out. Online it starts at once; offline it asks first, since logging
 * back in needs a connection. Either way `LoggingOut` covers the page meanwhile.
 * Render `dialog` beside the control that calls `logOut`. What was saved in this
 * browser goes too (`endSession`; AuthContext does it for sessions that end any
 * other way).
 */
export function useLogOut(onCloseFocus?: () => void) {
  const offline = useOffline();
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  // The connection came back: the question no longer applies, and mustn't return with the next drop.
  if (asking && !offline) setAsking(false);

  const now = async () => {
    // "Stay logged in" no longer means anything.
    setAsking(false);
    setLeaving(true);
    try {
      if (await endSession("/login")) {
        // A full page load is coming, and the box stays up until then. If it never comes (another tab
        // was logging out and the connection dropped), the box can't be left covering the page.
        setTimeout(() => setLeaving(false), GIVE_UP_AFTER);
        return;
      }
      router.push("/login");
    } catch (error) {
      console.error("Failed to log out", error);
    }
    setLeaving(false);
  };

  const dialog = (
    <Dialog open={asking} onOpenChange={setAsking}>
      <DialogContent
        className="max-w-[calc(100%-2rem)] sm:max-w-md"
        onCloseAutoFocus={
          onCloseFocus &&
          ((event) => {
            event.preventDefault();
            onCloseFocus();
          })
        }
      >
        <DialogHeader className="pr-6 text-left">
          <DialogTitle>Log out while offline?</DialogTitle>
          <DialogDescription>
            You won&apos;t be able to log back in or see your saved data until you reconnect. Changes that
            haven&apos;t been saved yet will be lost.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2 sm:gap-0">
          <Button type="button" variant="outline" onClick={() => setAsking(false)}>
            Stay logged in
          </Button>
          <Button type="button" onClick={now}>
            Log out
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );

  /** Opens a dialog either way: the question, or the wait. */
  const logOut = () => {
    if (offline) setAsking(true);
    else void now();
  };

  return { logOut, dialog };
}

/** A quick log out is over before this, so nothing flashes. */
const SHOW_AFTER = { animationDelay: "400ms" };

/**
 * The wait while a log out runs, up to 7 seconds (option A from
 * `.mockups/ui-polish.html`). It covers the page from the start, since changes
 * made now may not be saved, but only shows after a moment. A log out can't be
 * called off, so there's no ✕ (which `DialogContent` always has) and Escape does nothing.
 * It's in the root layout: the top bar is drawn again when a page finishes loading or
 * the login ends, which would take the box with it.
 */
export function LoggingOut() {
  const open = useSyncExternalStore(subscribe, () => leaving, () => false);
  return (
    <DialogPrimitive.Root open={open}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay
          className="fade-in fixed inset-0 z-50 bg-black/80"
          style={SHOW_AFTER}
          // A click here would take focus out of the box.
          onMouseDown={(event) => event.preventDefault()}
        />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          onEscapeKeyDown={(event) => event.preventDefault()}
          onInteractOutside={(event) => event.preventDefault()}
          className="fade-in fixed inset-x-4 top-1/2 z-50 mx-auto flex max-w-xs -translate-y-1/2 items-center justify-center gap-3 border border-line bg-card p-6 shadow-pop focus:outline-none"
          style={SHOW_AFTER}
        >
          <LoaderCircle
            className="h-5 w-5 shrink-0 animate-spin text-gold motion-reduce:animate-pulse"
            aria-hidden="true"
          />
          <DialogPrimitive.Title className="font-display text-lg font-semibold">Logging out…</DialogPrimitive.Title>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
