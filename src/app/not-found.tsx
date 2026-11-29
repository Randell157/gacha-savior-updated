import Link from "next/link";
import { Button } from "@/components/ui/button";
import { CenteredPage } from "@/components/PageShell";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <CenteredPage>
      <div className="frame w-full max-w-md px-6 py-8 text-center sm:px-8">
        <span aria-hidden className="mx-auto mb-5 mt-1 grid h-11 w-11 rotate-45 place-items-center border-[1.5px] border-gold">
          <span className="-rotate-45 font-display text-base font-semibold text-gold">?</span>
        </span>
        <h1 className="font-display text-[1.75rem] font-semibold tracking-[0.03em]">Page not found</h1>
        <p className="mt-2 text-ink-2">We couldn&apos;t find the page you were looking for.</p>
        <Button asChild className="mt-6">
          <Link href="/">Go home</Link>
        </Button>
      </div>
    </CenteredPage>
  );
}
