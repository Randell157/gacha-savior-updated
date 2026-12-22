"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { loadQuickSearch } from "@/lib/laterParts";
import { cn } from "@/lib/utils";
import { RAIL_BUTTON } from "@/components/railStyles";

// The dialog and its data (every name, plus the material cost file) load the
// first time the search opens, so they stay out of every page's first load.
const QuickSearchDialog = dynamic(loadQuickSearch, { ssr: false });

/**
 * The header's search button (design "A" from `.mockups/quick-search.html`),
 * and Ctrl+K / ⌘K from anywhere on the site, which opens it too (or closes it).
 */
export default function QuickSearch() {
  const [open, setOpen] = useState(false);
  // Mounted after the first open and kept, so reopening is instant.
  const [used, setUsed] = useState(false);
  // Where focus goes back to on closing: what had it when the search opened.
  const returnFocus = useRef<HTMLElement | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const remember = () => {
    returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setUsed(true);
        setOpen((current) => {
          if (!current) remember();
          return !current;
        });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <>
      <Button
        ref={button}
        type="button"
        variant="ghost"
        className={cn(
          "relative h-9 w-9 gap-2 border border-rail-line px-0 font-normal after:absolute after:-inset-1 xl:w-auto xl:px-2.5",
          RAIL_BUTTON
        )}
        aria-label="Search (Ctrl+K)"
        title="Search (Ctrl+K)"
        aria-keyshortcuts="Control+K Meta+K"
        onClick={() => {
          remember();
          setUsed(true);
          setOpen(true);
        }}
      >
        <Search className="h-4 w-4" aria-hidden="true" />
        {/* Visible "Search" is part of the name "Search (Ctrl+K)". The key hint is drawn by CSS, so it isn't
            text that has to match the name. */}
        <span className="hidden text-[13px] xl:inline">Search</span>
        <span
          aria-hidden="true"
          className="hidden rounded-sm border border-rail-line px-1 text-[11px] leading-4 before:content-['Ctrl_K'] xl:inline"
        />
      </Button>
      {used && (
        <QuickSearchDialog
          open={open}
          onOpenChange={setOpen}
          onCloseFocus={() => {
            const target = returnFocus.current;
            (target && target.isConnected && target !== document.body ? target : button.current)?.focus();
          }}
        />
      )}
    </>
  );
}
