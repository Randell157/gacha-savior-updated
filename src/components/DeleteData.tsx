"use client";

import { useRef, useState } from "react";
import { EmailAuthProvider, reauthenticateWithCredential, signOut } from "firebase/auth";
import { FirebaseError } from "firebase/app";
import { auth } from "@/lib/firebase";
import { setSignedInCookie } from "@/lib/signedInCookie";
import { useAuth } from "@/contexts/AuthContext";
import { clearRememberedTabState } from "@/hooks/useRememberedState";
import { useGenshinData } from "@/hooks/useGenshinData";
import { useWishData } from "@/hooks/useWishData";
import { useOfflineLock, type OfflineLock } from "@/hooks/useOfflineLock";
import { NOT_CONFIRMED } from "@/lib/offline";
import OfflineNote from "@/components/OfflineNote";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

const DELETE_BUTTON =
  "shrink-0 border-danger-text text-danger-text hover:bg-danger-text/10 hover:text-danger-text";

const ACCOUNT_ERRORS: Record<string, string> = {
  "auth/invalid-credential": "That password isn't right.",
  "auth/wrong-password": "That password isn't right.",
  "auth/too-many-requests": "Too many tries. Wait a few minutes and try again.",
};

function Row({
  title,
  text,
  action,
}: {
  title: string;
  text: string;
  action: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-line/45 px-4 py-4 first-of-type:border-t-0 sm:px-6">
      <div className="min-w-0 flex-[1_1_16rem]">
        <h3 className="text-sm font-bold">{title}</h3>
        <p className="mt-0.5 text-sm text-ink-2">{text}</p>
      </div>
      {action}
    </div>
  );
}

/**
 * Profile's panel for deleting the upload, the wish history or the whole
 * account. The upload and the wish history are deleted separately (option "A"
 * from `.mockups/delete-wishes.html`): wishes older than the game's six months
 * may exist nowhere else.
 */
export default function DeleteData() {
  const { publicProfile } = useAuth();
  const { data } = useGenshinData();
  const { wishes } = useWishData();
  const [deleted, setDeleted] = useState<"upload" | "upload-public" | "wishes" | null>(null);
  const message = useRef<HTMLParagraphElement>(null);
  const lock = useOfflineLock();

  return (
    <section
      aria-labelledby="delete-data"
      className="overflow-hidden border-y border-danger-text/55 bg-card sm:border"
    >
      <h2
        id="delete-data"
        className="px-4 pt-4 font-display text-base font-semibold tracking-[0.03em] text-danger-text sm:px-6"
      >
        Delete data
      </h2>
      {deleted && (
        <p
          key={deleted}
          ref={message}
          tabIndex={-1}
          role="status"
          className="fade-up mx-4 mt-3 border border-line bg-accent p-3 text-sm text-foreground outline-none sm:mx-6"
        >
          {deleted === "upload-public"
            ? "Your upload was deleted, and your public profile is off."
            : deleted === "upload"
              ? "Your upload was deleted."
              : "Your wish history was deleted."}
        </p>
      )}
      <div>
        {data && (
          <Row
            title="Delete my upload"
            text={
              publicProfile
                ? "Removes your Genshin data, timeline and public profile, but keeps your account and your wish history."
                : "Removes your Genshin data and timeline but keeps your account and your wish history."
            }
            action={
              <DeleteUpload
                sectionLock={lock}
                publicProfile={publicProfile}
                onDeleted={(wasPublic) => setDeleted(wasPublic ? "upload-public" : "upload")}
                focusMessage={() => message.current?.focus()}
              />
            }
          />
        )}
        {wishes && wishes.pulls.length > 0 && (
          <Row
            title="Delete my wish history"
            text="Removes your saved wishes. Your upload and account stay."
            action={
              <DeleteWishes
                sectionLock={lock}
                count={wishes.pulls.length}
                onDeleted={() => setDeleted("wishes")}
                focusMessage={() => message.current?.focus()}
              />
            }
          />
        )}
        <Row
          title="Delete my account"
          text={
            publicProfile
              ? "Removes your account, public profile and everything in it, for good."
              : "Removes your account and everything in it, for good."
          }
          action={<DeleteAccount sectionLock={lock} />}
        />
      </div>
      <OfflineNote lock={lock} className="mb-4 mt-0 px-4 sm:px-6" />
    </section>
  );
}

function DeleteUpload({
  sectionLock,
  publicProfile,
  onDeleted,
  focusMessage,
}: {
  /** Switches the button that opens this off; the open dialog has a line of its own */
  sectionLock: OfflineLock;
  publicProfile: boolean;
  onDeleted: (wasPublic: boolean) => void;
  focusMessage: () => void;
}) {
  const { deleteUpload, timeline } = useGenshinData();
  const { wishes } = useWishData();
  const [isOpen, setIsOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const lock = useOfflineLock();
  // A delete sent just before the connection went finishes later; the dialog can be closed meanwhile.
  const waiting = isDeleting && !lock.offline;
  const [error, setError] = useState("");
  const deleted = useRef(false);

  const confirm = async () => {
    setIsDeleting(true);
    setError("");
    const wasPublic = publicProfile;
    try {
      await deleteUpload();
      deleted.current = true;
      setIsOpen(false);
      onDeleted(wasPublic);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Check your connection and try again.");
      setIsDeleting(false);
    }
  };

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (waiting) return;
        setError("");
        setIsOpen(open);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline" className={DELETE_BUTTON} {...sectionLock.control}>
          Delete upload
        </Button>
      </DialogTrigger>
      <DialogContent
        onCloseAutoFocus={(e) => {
          // The button that opened this goes away with the upload.
          if (deleted.current) {
            e.preventDefault();
            focusMessage();
          }
        }}
      >
        <DialogHeader className="space-y-2.5 pr-6 text-left">
          <DialogTitle>Delete your upload?</DialogTitle>
          <DialogDescription className="text-foreground">
            This permanently removes your Genshin characters, weapons, artifacts, materials, showcases and Traveler
            element
            {timeline.length > 0
              ? `, and your timeline (${timeline.length} upload${timeline.length === 1 ? "" : "s"} since ${new Date(
                  timeline[0].at
                ).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })})`
              : ""}
            .
          </DialogDescription>
          {publicProfile && (
            <p className="text-sm text-foreground">
              <strong>Your public profile goes too.</strong> Its link stops working, and it stays off after your next
              upload until you switch it on again.
            </p>
          )}
          <p className="text-sm text-muted-foreground">
            {wishes && wishes.pulls.length > 0
              ? "Your account and wish history stay (wish history has its own Delete button), and you can upload again any time."
              : "Your account stays, and you can upload again any time."}
          </p>
        </DialogHeader>
        {error && (
          <p role="alert" className="text-sm text-danger-text">
            Couldn&apos;t delete your upload. {error}
          </p>
        )}
        <OfflineNote lock={lock}>{isDeleting ? NOT_CONFIRMED : undefined}</OfflineNote>
        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" disabled={waiting} onClick={() => setIsOpen(false)}>
            Cancel
          </Button>
          <Button variant="destructive" disabled={waiting} onClick={confirm} {...lock.control}>
            {waiting ? "Deleting..." : "Delete upload"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DeleteWishes({
  sectionLock,
  count,
  onDeleted,
  focusMessage,
}: {
  sectionLock: OfflineLock;
  count: number;
  onDeleted: () => void;
  focusMessage: () => void;
}) {
  const { deleteHistory } = useWishData();
  const [isOpen, setIsOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const lock = useOfflineLock();
  // A delete sent just before the connection went finishes later; the dialog can be closed meanwhile.
  const waiting = isDeleting && !lock.offline;
  const [error, setError] = useState("");
  const deleted = useRef(false);

  const confirm = async () => {
    setIsDeleting(true);
    setError("");
    try {
      await deleteHistory();
      deleted.current = true;
      setIsOpen(false);
      onDeleted();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Check your connection and try again.");
      setIsDeleting(false);
    }
  };

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (waiting) return;
        setError("");
        setIsOpen(open);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline" className={DELETE_BUTTON} {...sectionLock.control}>
          Delete wish history
        </Button>
      </DialogTrigger>
      <DialogContent
        onCloseAutoFocus={(e) => {
          // The button that opened this goes away with the history.
          if (deleted.current) {
            e.preventDefault();
            focusMessage();
          }
        }}
      >
        <DialogHeader>
          <DialogTitle>Delete your wish history?</DialogTitle>
          <DialogDescription>
            This removes all {count.toLocaleString("en-US")} saved wishes and your Pull savings numbers. The game only shows the last six months, so
            older wishes come back only if you still have a file that holds them, such as a paimon.moe export.
          </DialogDescription>
        </DialogHeader>
        {error && (
          <p role="alert" className="text-sm text-danger-text">
            Couldn&apos;t delete your wish history. {error}
          </p>
        )}
        <OfflineNote lock={lock}>{isDeleting ? NOT_CONFIRMED : undefined}</OfflineNote>
        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" disabled={waiting} onClick={() => setIsOpen(false)}>
            Cancel
          </Button>
          <Button variant="destructive" disabled={waiting} onClick={confirm} {...lock.control}>
            {waiting ? "Deleting..." : "Delete wish history"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DeleteAccount({ sectionLock }: { sectionLock: OfflineLock }) {
  const { startAccountDelete } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const lock = useOfflineLock();
  // A delete sent just before the connection went finishes later; the dialog can be closed meanwhile.
  const waiting = isDeleting && !lock.offline;
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lock.offline) return;
    const user = auth.currentUser;
    if (!user?.email) {
      setError("Log out, log back in, and try again.");
      return;
    }

    setIsDeleting(true);
    setError("");
    try {
      await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password));
      const token = await user.getIdToken(true);
      // The route deletes the profile partway: keep this page (and any error) up.
      startAccountDelete();
      const response = await fetch("/api/account/delete", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        setError(result.error ?? "Couldn't delete your account. Please try again.");
        setIsDeleting(false);
        return;
      }
      await signOut(auth).catch(() => {});
      setSignedInCookie(false);
      clearRememberedTabState();
      // A full load, so RequireAuth's move to /login can't win over this.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- see above
      window.location.assign("/");
    } catch (error) {
      setError(
        (error instanceof FirebaseError && ACCOUNT_ERRORS[error.code]) ||
          "Couldn't delete your account. Please try again."
      );
      console.error("Deleting account failed:", error);
      setIsDeleting(false);
    }
  };

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (waiting) return;
        setPassword("");
        setError("");
        setIsOpen(open);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline" className={DELETE_BUTTON} {...sectionLock.control}>
          Delete account
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete your account?</DialogTitle>
          <DialogDescription>
            This permanently removes your account, your username and everything you uploaded. It
            can&apos;t be undone. Enter your password to confirm.
          </DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={handleSubmit}>
          <div>
            <label htmlFor="delete-account-password" className="sr-only">
              Password
            </label>
            <Input
              id="delete-account-password"
              type="password"
              autoComplete="current-password"
              required
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          {error && (
            <p role="alert" className="text-sm text-danger-text">
              {error}
            </p>
          )}
          <OfflineNote lock={lock} />
          <DialogFooter className="gap-2 sm:gap-0">
            <Button type="button" variant="outline" disabled={waiting} onClick={() => setIsOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="destructive" disabled={waiting} {...lock.control}>
              {waiting ? "Deleting..." : "Delete account"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
