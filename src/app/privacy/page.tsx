import Link from "next/link";
import PageShell from "@/components/PageShell";

const LINK_CLASS = "font-semibold text-gold underline underline-offset-2";

export default function PrivacyPage() {
  return (
    <PageShell title="Privacy Policy" panel="padded">
      <div className="mx-auto max-w-[65ch] text-base leading-relaxed text-ink-2">
        <p className="mb-3 text-xs font-semibold text-muted-foreground">Last updated: December 29, 2026</p>
        <p className="mb-5">
          Gacha Savior is a personal fan project for tracking your Genshin Impact account. This page explains what the site
          saves, what stays in your browser and how to delete your data.
        </p>

        <h2 className="section-title mb-2.5 mt-7">What your account stores</h2>
        <p className="mb-2.5">
          When you create an account, the site saves your email address, username and the date your account was created. You
          can also add a profile picture.
        </p>
        <p className="mb-2.5">
          Firebase Authentication, a Google service, handles your password. Gacha Savior never saves it as you typed it.
          Firebase keeps a hashed (scrambled) copy. If you log in with your username, your password passes through the
          site&apos;s server so Firebase can check it. The server doesn&apos;t keep it.
        </p>
        <p className="mb-2">When you upload or add data, the site saves:</p>
        <ul className="mb-3 list-disc space-y-1 pl-5">
          <li>
            your Genshin Impact exports: characters, weapons, artifacts, materials, team showcases, showcase options, Traveler
            element, owned dates and upload timeline
          </li>
          <li>your wish history, your game UID from wish exports and Pull savings numbers</li>
          <li>your character notes, tags and favorites</li>
          <li>your artifact Keep marks</li>
          <li>your material planner goals and farming ticks</li>
          <li>your saved teams and endgame lineups</li>
        </ul>

        <h2 className="section-title mb-2.5 mt-7">Public profiles</h2>
        <p className="mb-2.5">
          Your public profile is off unless you turn it on. When it&apos;s on, anyone with the link can see:
        </p>
        <ul className="mb-2.5 list-disc space-y-1 pl-5">
          <li>your username and profile picture</li>
          <li>the team showcases you chose, with their characters, weapons, artifacts, constellations and talents</li>
          <li>when those builds were last updated</li>
        </ul>
        <p className="mb-2.5">
          Your email, game UID, full inventory, wish history, notes, tags, planner, teams and lineups stay private. If you
          turn off your public profile or delete your upload, the public copy is removed right away. Gacha
          Savior&apos;s own link preview clears within a minute. Apps such as Discord or X can keep their cached copy longer.
        </p>

        <h2 className="section-title mb-2.5 mt-7">What stays in your browser</h2>
        <p className="mb-2">Your browser keeps:</p>
        <ul className="mb-3 list-disc space-y-1 pl-5">
          <li>your sign-in, so you stay logged in</li>
          <li>an offline copy of your saved data, which is cleared when you log out</li>
          <li>copies of pages and icons, so you can read them offline</li>
          <li>
            small settings, such as your theme, side art, recent quick searches, tabs and filters, and whether you&apos;ve
            seen the Quick guide
          </li>
        </ul>

        <h2 className="section-title mb-2.5 mt-7">Cookies and tracking</h2>
        <p className="mb-2.5">
          A cookie is a small note a website saves in your browser. This site sets one, called{" "}
          <code className="rounded-sm bg-muted px-1.5 py-0.5 text-sm text-foreground">gs_signed_in</code>, which lasts up to a
          year while you stay logged in. It only notes that this browser is signed in, so the home page can take you straight
          to Your games. The site has no ads, analytics or tracking cookies.
        </p>

        <h2 className="section-title mb-2.5 mt-7">Limits on tries</h2>
        <p className="mb-2.5">
          The site limits how often someone can try to log in with a username or ask for a password reset. This blocks abuse
          and keeps the site within its free plan.
        </p>
        <p className="mb-2.5">
          To count tries, the site saves a hashed (scrambled) version of your IP address, which is the number that identifies
          your internet connection. It also saves when you tried, plus a per-account password reset counter. The site&apos;s
          database never stores your plain IP address. Vercel and Google may keep it in their own server logs. Each limit
          record has an expiration time, but it may stay stored after that.
        </p>

        <h2 className="section-title mb-2.5 mt-7">Services that run the site</h2>
        <p className="mb-2.5">
          Firebase (Google) handles accounts and saved data. Vercel hosts the website. The Contact page&apos;s form is a
          Google Form. Gacha Savior never sells your data or shares it with advertisers or data brokers.
        </p>

        <h2 className="section-title mb-2.5 mt-7">Deleting your data</h2>
        <p className="mb-2">
          Open <b className="text-foreground">Profile</b> and scroll to <b className="text-foreground">Delete data</b>. You
          can:
        </p>
        <ul className="mb-2.5 list-disc space-y-1 pl-5">
          <li>
            delete your Genshin upload, which also removes your timeline, showcases, Traveler element, owned dates, notes,
            tags, favorites, Keep marks, planner goals, farming ticks, teams, lineups and public profile
          </li>
          <li>delete your wish history (when you have saved wishes), which also removes your Pull savings numbers</li>
          <li>delete your whole account, after entering your password</li>
        </ul>
        <p className="mb-2.5">
          Deleting your account permanently removes your login, username, profile, public profile, uploads, wishes, notes,
          plans and password reset counter. One small record stays: your internal account ID and the time you deleted it. It
          has no email, username or other personal details. It stops an old sign-in from bringing the account back.
        </p>

        <h2 className="section-title mb-2.5 mt-7">Questions</h2>
        <p>
          Have a privacy question? Use the{" "}
          <Link href="/contact" className={LINK_CLASS}>
            Contact
          </Link>{" "}
          page. You can send the form, email{" "}
          <a href="mailto:gachasaviorapp@gmail.com" className={LINK_CLASS}>
            gachasaviorapp@gmail.com
          </a>{" "}
          or open an issue on GitHub.
        </p>
      </div>
    </PageShell>
  );
}
