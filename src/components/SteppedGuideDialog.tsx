"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { spotLayout } from "@/lib/guide";
import { cn } from "@/lib/utils";

export interface SteppedGuideStep {
  title: string;
  /** Value of `data-guide="..."` to spotlight and point at when visible and enabled */
  target?: string | null;
  /** Fallback drawing shown when this step isn't pointing at the page */
  art?: React.ReactNode;
  /** Step body; receives whether the spotlight arrow is currently active */
  body: React.ReactNode | ((pointing: boolean) => React.ReactNode);
}

/** A step's pointing layout; "measuring" draws the card without its drawing to see if it fits. */
type Spot = ReturnType<typeof spotLayout> | "measuring";

/** Skip targets that are disabled, inside a disabled fieldset, or locked offline. */
function isTargetDisabled(el: Element): boolean {
  if (el.matches(":disabled, [aria-disabled='true'], [data-offline-lock]")) return true;
  if (el.closest("fieldset:disabled") !== null) return true;
  const buttons = el.querySelectorAll("button");
  if (buttons.length > 0) {
    const anyEnabled = [...buttons].some(
      (b) => !b.matches(":disabled, [aria-disabled='true'], [data-offline-lock]")
    );
    if (!anyEnabled) return true;
  }
  return false;
}

/**
 * Shared stepped Codex guide dialog used by QuickGuide and the Step 8 page
 * guides: diamond progress row, focus on each step's title, tap-outside
 * ignored, spotlight ring + curved arrow when the target is visible and
 * enabled with room, and a fallback drawing otherwise.
 */
export default function SteppedGuideDialog({
  open,
  onOpenChange,
  onClose,
  onCloseFocus,
  canPoint = true,
  steps,
  lastAction,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Runs on any close (Skip, ✕, Escape, or last button) */
  onClose?: () => void;
  /** Puts focus back where the guide was opened from */
  onCloseFocus: () => void;
  /** When false, every step uses its fallback drawing instead of pointing */
  canPoint?: boolean;
  steps: SteppedGuideStep[];
  /** Custom primary button on the last step; defaults to "Done" */
  lastAction?: (close: () => void, buttonClass: string) => React.ReactNode;
}) {
  const [step, setStep] = useState(0);
  const [spot, setSpot] = useState<Spot>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);

  const last = step === steps.length - 1;
  const current = steps[step];

  /** Draws `next`'s pointing layout if it has a visible, enabled target with room; its drawing otherwise. */
  const layOut = (next: number) => {
    const name = canPoint ? (steps[next]?.target ?? null) : null;
    flushSync(() => {
      setStep(next);
      setSpot(name ? "measuring" : null);
    });
    const card = cardRef.current;
    if (!name || !card) return;
    window.scrollTo(0, 0);
    const target = [...document.querySelectorAll(`[data-guide="${name}"]`)].find(
      (el) => el.getClientRects().length > 0 && !isTargetDisabled(el)
    );
    flushSync(() =>
      setSpot(
        target
          ? spotLayout(
              target.getBoundingClientRect(),
              { width: card.offsetWidth, height: card.offsetHeight },
              { width: document.documentElement.clientWidth, height: window.innerHeight }
            )
          : null
      )
    );
  };

  const go = (next: number) => {
    // The new title is on the page before it takes focus, so it's read out.
    layOut(next);
    titleRef.current?.focus();
  };

  // Follow the target when the window or the page under the guide changes size.
  const follow = useEffectEvent(() => layOut(step));
  const pointing = open && canPoint && Boolean(current?.target);
  useEffect(() => {
    if (!pointing) return;
    const onResize = () => follow();
    window.addEventListener("resize", onResize);
    const main = document.getElementById("main");
    const observer = new ResizeObserver(onResize);
    if (main) observer.observe(main);
    return () => {
      window.removeEventListener("resize", onResize);
      observer.disconnect();
    };
  }, [pointing]);

  // The page behind can't take a file while the guide is over it, and the browser would open it instead.
  useEffect(() => {
    if (!open) return;
    const block = (event: DragEvent) => event.preventDefault();
    window.addEventListener("dragover", block);
    window.addEventListener("drop", block);
    return () => {
      window.removeEventListener("dragover", block);
      window.removeEventListener("drop", block);
    };
  }, [open]);

  const close = () => {
    onClose?.();
    onOpenChange(false);
  };

  // Dropping `canPoint` (e.g. going offline or leaving the page) drops pointing at once.
  const activeSpot = canPoint ? spot : null;
  const spotted = activeSpot && activeSpot !== "measuring" ? activeSpot : null;
  const points = !!activeSpot;
  const button = "min-h-11 sm:min-h-10";

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : close())}>
      <DialogContent
        ref={cardRef}
        aria-describedby={undefined}
        className="max-h-[90dvh] max-w-[calc(100%-2rem)] gap-0 overflow-y-auto p-4 sm:max-w-md sm:p-6"
        style={spotted ? { top: spotted.cardCenter } : undefined}
        // With a ring, its shadow dims the page and leaves the target clear.
        overlayClassName={spotted ? "bg-transparent" : undefined}
        overlayChildren={
          spotted && (
            <div aria-hidden>
              <div
                className="absolute border-2 border-rail-gold shadow-[0_0_0_200vmax_rgb(0_0_0/0.8)]"
                style={{
                  left: spotted.target.left - 4,
                  top: spotted.target.top - 4,
                  width: spotted.target.width + 8,
                  height: spotted.target.height + 8,
                }}
              />
              <svg className="absolute inset-0 h-full w-full fill-none stroke-rail-gold">
                <path d={spotted.arrow} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
          )
        }
        onInteractOutside={(event) => event.preventDefault()}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          titleRef.current?.focus();
          if (canPoint && steps[0]?.target) {
            queueMicrotask(() => {
              if (cardRef.current) layOut(0);
            });
          }
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          // Gone from the screen, so it starts at step 1 next time.
          setStep(0);
          setSpot(null);
          onCloseFocus();
        }}
      >
        <div aria-hidden className="mb-3 flex items-center gap-2 pr-8 text-xs font-semibold text-muted-foreground">
          {steps.map((s, i) => (
            <span
              key={s.title}
              className={cn("ornament h-[9px] w-[9px] rotate-45 border border-gold", i === step && "bg-gold")}
            />
          ))}
          <span className="ml-1.5">
            Step {step + 1} of {steps.length}
          </span>
        </div>
        <DialogTitle
          ref={titleRef}
          tabIndex={-1}
          className="pr-8 font-display text-xl font-semibold leading-tight tracking-[0.03em] outline-none"
        >
          <span className="sr-only">
            Step {step + 1} of {steps.length}:{" "}
          </span>
          {current?.title}
        </DialogTitle>

        {!points && current?.art}

        <div className="mt-3 text-sm leading-relaxed text-ink-2">
          {typeof current?.body === "function" ? current.body(points) : current?.body}
        </div>

        <div className="mt-5 flex items-center justify-end gap-2">
          {!last && (
            <Button
              type="button"
              variant="ghost"
              onClick={close}
              className={cn(button, "-ml-2 mr-auto text-muted-foreground")}
            >
              Skip
            </Button>
          )}
          {step > 0 && (
            <Button type="button" variant="outline" onClick={() => go(step - 1)} className={button}>
              Back
            </Button>
          )}
          {!last ? (
            <Button type="button" onClick={() => go(step + 1)} className={button}>
              Next
            </Button>
          ) : lastAction ? (
            lastAction(close, button)
          ) : (
            <Button type="button" onClick={close} className={button}>
              Done
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
