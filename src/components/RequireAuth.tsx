"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { useGenshinData } from "@/hooks/useGenshinData";
import PageSkeleton, { type SkeletonKind } from "@/components/PageSkeleton";
import FinishSignup from "@/components/FinishSignup";
import { loadSavedPage } from "@/lib/offlineNavigation";
import { useFadeAfterLoading } from "@/hooks/useFadeAfterLoading";

/**
 * Wraps pages that need a signed-in user. Shows a loading skeleton shaped like
 * the page until auth and the user's saved data are ready, and sends
 * signed-out visitors to /login, unless the page passes `signedOut`, which is
 * shown to them instead. Children only render once `useGenshinData()` has
 * finished loading. An account with no profile (a cut-off sign-up) gets
 * FinishSignup instead, until it picks a username.
 */
export default function RequireAuth({
  skeleton,
  signedOut,
  children,
}: {
  /** Shape of the loading skeleton; defaults to a grid of cards */
  skeleton?: SkeletonKind;
  /** What signed-out visitors see instead of being sent to /login */
  signedOut?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { user, profileMissing, loading: authLoading } = useAuth();
  const { loading: dataLoading } = useGenshinData();
  const router = useRouter();
  const redirect = !authLoading && !user && !signedOut;
  useFadeAfterLoading(authLoading || dataLoading);

  useEffect(() => {
    if (redirect) {
      if (!loadSavedPage("/login", { replace: true })) router.replace("/login");
    }
  }, [redirect, router]);

  if (!authLoading && !user && signedOut) {
    return <>{signedOut}</>;
  }
  if (authLoading || !user || dataLoading) {
    return <PageSkeleton kind={skeleton} />;
  }
  if (profileMissing) {
    // Keyed to the account, so another account's check starts over.
    return <FinishSignup key={user.uid} user={user} skeleton={skeleton} />;
  }

  return <>{children}</>;
}
