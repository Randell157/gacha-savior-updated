"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useState,
} from "react";
import { onAuthStateChanged, User } from "firebase/auth";
import { doc, onSnapshot } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { finishSigningOut, followOtherTabs, savedDataDeleted, sessionEndedElsewhere } from "@/lib/endSession";
import { hasSignedInCookie, setSignedInCookie } from "@/lib/signedInCookie";

interface AuthContextType {
  user: User | null;
  username: string | null;
  /** When the account was created (users/{uid}.createdAt, an ISO string) */
  createdAt: string | null;
  /** The character chosen as the profile picture (users/{uid}.avatar) */
  avatar: string | null;
  /** The uploaded profile picture, a JPEG data URL (users/{uid}.avatarImage) */
  avatarImage: string | null;
  /** Whether the public profile is switched on (users/{uid}.publicProfile) */
  publicProfile: boolean;
  /**
   * Signed in, but users/{uid} doesn't exist: sign-up was cut off between
   * making the login and saving the username. RequireAuth then shows
   * FinishSignup instead of the page.
   */
  profileMissing: boolean;
  /**
   * Called by Delete account just before its request: the route deletes the
   * profile partway through, and the page (with the dialog and any error it
   * shows) must stay rather than turn into FinishSignup. Held until sign-out.
   */
  startAccountDelete: () => void;
  loading: boolean;
  error: string | null;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  username: null,
  createdAt: null,
  avatar: null,
  avatarImage: null,
  publicProfile: false,
  profileMissing: false,
  startAccountDelete: () => {},
  loading: true,
  error: null,
});

export const useAuth = () => useContext(AuthContext);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [user, setUser] = useState<User | null>(null);
  const [username, setUsername] = useState<string | null>(null);
  const [createdAt, setCreatedAt] = useState<string | null>(null);
  const [avatar, setAvatar] = useState<string | null>(null);
  const [avatarImage, setAvatarImage] = useState<string | null>(null);
  const [publicProfile, setPublicProfile] = useState(false);
  const [profileMissing, setProfileMissing] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);


  useEffect(() => {
    let unsubscribeProfile: (() => void) | undefined;
    // An account was in use here: last time (the cookie), or since its profile loaded. A login that
    // sign-up removes again, because the username was taken, isn't one: the page must stay to say so.
    let hadSession = hasSignedInCookie();
    const stopFollowing = followOtherTabs();

    let unsubscribe: (() => void) | undefined;
    let stopped = false;
    const listen = () => {
      if (stopped) return;
      unsubscribe = onAuthStateChanged(
        auth,
        (user) => {
          unsubscribeProfile?.();
          unsubscribeProfile = undefined;
          setUser(user);
          // However the session ended, what it saved in this browser goes with it: the
          // pages for offline use, this tab's choices and Firestore's data. Log out and
          // Delete account do it themselves; this is for another tab or an ended login.
          if (!user && hadSession) void sessionEndedElsewhere();
          if (!user) hadSession = false;
          setSignedInCookie(!!user);
          if (!user) {
            setUsername(null);
            setCreatedAt(null);
            setAvatar(null);
            setAvatarImage(null);
            setPublicProfile(false);
            setProfileMissing(false);
            setDeletingAccount(false);
            setLoading(false);
            return;
          }
          setLoading(true);
          // Listen instead of reading once: right after sign-up, the profile is
          // written a moment after the account exists.
          unsubscribeProfile = onSnapshot(
            doc(db, "users", user.uid),
            // Metadata changes too, so a "no profile" read from the cache (offline)
            // is followed by the server's answer even when the data is the same.
            { includeMetadataChanges: true },
            (snapshot) => {
              const profile = snapshot.exists() ? snapshot.data() : undefined;
              if (profile) hadSession = true;
              // Only the server can say there's no profile: offline, the cache doesn't know.
              setProfileMissing(!snapshot.exists() && !snapshot.metadata.fromCache);
              setUsername(profile?.username ?? null);
              setCreatedAt(typeof profile?.createdAt === "string" ? profile.createdAt : null);
              setAvatar(typeof profile?.avatar === "string" ? profile.avatar : null);
              setAvatarImage(
                typeof profile?.avatarImage === "string" && profile.avatarImage.startsWith("data:image/jpeg;base64,")
                  ? profile.avatarImage
                  : null
              );
              setPublicProfile(profile?.publicProfile === true);
              setLoading(false);
            },
            (err) => {
              // Signing out can cancel the listener with a permission error.
              if (auth.currentUser?.uid !== user.uid) return;
              // Firestore was stopped because its saved data was deleted, here or in another tab that logged out.
              if (err.code === "aborted") {
                savedDataDeleted();
                return;
              }
              console.error("Error fetching user data:", err);
              setError("Refresh the page to try again.");
              setLoading(false);
            }
          );
        },
        (err) => {
          console.error("Auth state change error:", err);
          setError("Refresh the page to try again.");
          setLoading(false);
        }
      );
    };
    const finishing = finishSigningOut();
    if (finishing) void finishing.then(listen);
    else listen();

    return () => {
      stopped = true;
      unsubscribe?.();
      unsubscribeProfile?.();
      stopFollowing();
    };
  }, []);

  return (
    <AuthContext.Provider value={{
        user,
        username,
        createdAt,
        avatar,
        avatarImage,
        publicProfile,
        profileMissing: profileMissing && !deletingAccount,
        startAccountDelete: () => setDeletingAccount(true),
        loading,
        error,
      }}>
      {children}
    </AuthContext.Provider>
  );
};
