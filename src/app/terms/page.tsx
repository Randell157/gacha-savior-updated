import Link from "next/link";
import PageShell from "@/components/PageShell";

const LINK_CLASS = "font-semibold text-gold underline underline-offset-2";

export default function TermsPage() {
  return (
    <PageShell title="Terms" panel="padded">
      <div className="mx-auto max-w-[65ch] text-base leading-relaxed text-ink-2">
        <p className="mb-3 text-xs font-semibold text-muted-foreground">Last updated: December 27, 2026</p>
        <p className="mb-5">These are the rules for using Gacha Savior.</p>

        <h2 className="section-title mb-2.5 mt-7">Unofficial fan project</h2>
        <p className="mb-2.5">
          Gacha Savior is a free fan project. It isn&apos;t part of HoYoverse, and HoYoverse hasn&apos;t approved it. Genshin
          Impact, Honkai: Star Rail, Zenless Zone Zero and all their names, characters and artwork belong to HoYoverse.
        </p>

        <h2 className="section-title mb-2.5 mt-7">Who can use it</h2>
        <p className="mb-2.5">
          You must be at least 13 years old (or the minimum age where you live) to create an account.
        </p>

        <h2 className="section-title mb-2.5 mt-7">Your data stays yours</h2>
        <p className="mb-2.5">
          The exports, wish files, notes and plans you add are still yours. You only let Gacha Savior store them and show them
          to you. If you turn on your public profile, you also let it show your chosen showcases to visitors.
        </p>

        <h2 className="section-title mb-2.5 mt-7">Fair use</h2>
        <p className="mb-2.5">
          Use the site normally. Don&apos;t try to break or overload it, get around its limits or upload harmful files.
          Don&apos;t scrape it (copy its pages in bulk with a program). Don&apos;t pretend to be another player. Accounts that
          abuse the site may be removed.
        </p>

        <h2 className="section-title mb-2.5 mt-7">No guarantees</h2>
        <p className="mb-2.5">
          Gacha Savior is free and comes as it is. It may go down, and it may get things wrong. Pity odds, Crit Value and Pull
          savings are estimates to help you, not official game numbers. Keep your own copies of your wish exports, because the
          game only shows six months of history.
        </p>

        <h2 className="section-title mb-2.5 mt-7">Changes and contact</h2>
        <p>
          These terms may change as the site grows. The date at the top shows the latest update. Questions? Use the{" "}
          <Link href="/contact" className={LINK_CLASS}>
            Contact
          </Link>{" "}
          page.
        </p>
      </div>
    </PageShell>
  );
}
