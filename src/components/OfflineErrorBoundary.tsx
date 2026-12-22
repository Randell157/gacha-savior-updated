"use client";

import { Component, type ReactNode } from "react";
import { isOffline } from "@/lib/connection";

/** A script the page needed wasn't there: webpack's and Turbopack's names for it. */
const isMissingScript = (error: unknown) =>
  error instanceof Error && (error.name === "ChunkLoadError" || /failed to load chunk/i.test(error.message));

/**
 * A page left before all of it had loaded is only partly saved, and would crash
 * offline. This shows /offline instead ("This page isn't saved yet", which it
 * isn't). Every other error goes on to Next.js's own error page.
 */
export default class OfflineErrorBoundary extends Component<{ children: ReactNode }, { error: unknown }> {
  state = { error: null as unknown };

  static getDerivedStateFromError(error: unknown) {
    return { error };
  }

  componentDidCatch(error: unknown) {
    if (!isMissingScript(error) || !isOffline() || !navigator.serviceWorker?.controller) return;
    const { pathname, search } = window.location;
    window.location.replace(`/offline?from=${encodeURIComponent(pathname + search)}`);
  }

  render() {
    const { error } = this.state;
    if (error === null) return this.props.children;
    if (isMissingScript(error) && isOffline() && navigator.serviceWorker?.controller) return null;
    throw error;
  }
}
