"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { signOut } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { loadSavedPage } from "@/lib/offlineNavigation";
import { clearSavedPages } from "@/lib/savedPages";
import { setSignedInCookie } from "@/lib/signedInCookie";
import { clearRememberedTabState } from "@/hooks/useRememberedState";
import { useOffline } from "@/hooks/useConnection";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

/**
 * Logging out. Online it happens at once; offline it asks first, since logging
 * back in needs a connection. Render `dialog` beside the control that calls
 * `logOut`. The pages saved for offline use go too (AuthContext does it for
 * sessions that end any other way).
 */
export function useLogOut(onCloseFocus?: () => void) {
  const offline = useOffline();
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  // The connection came back: the question no longer applies, and mustn't return with the next drop.
  if (asking && !offline) setAsking(false);

  const now = async () => {
    try {
      // First, since the page moves on as soon as the account is gone.
      await clearSavedPages();
      await signOut(auth);
      setSignedInCookie(false);
      clearRememberedTabState();
      if (!loadSavedPage("/login")) router.push("/login");
    } catch (error) {
      console.error("Failed to log out", error);
    }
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
            You won&apos;t be able to log back in or see your saved data until you reconnect.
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

  /** Logs out, or opens the question. True when it opened. */
  const logOut = () => {
    if (offline) setAsking(true);
    else void now();
    return offline;
  };

  return { logOut, dialog };
}
