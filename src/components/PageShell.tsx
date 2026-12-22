import { Fragment } from "react";
import Link from "next/link";
import Header from "@/components/header";
import Footer from "@/components/footer";
import OfflineBanner from "@/components/OfflineBanner";
import { cn } from "@/lib/utils";

export interface Crumb {
  label: string;
  href: string;
}

export interface PageShellProps {
  /** Page heading, in Cinzel on the parchment */
  title: React.ReactNode;
  /** Links shown above the title, leading back up (e.g. "Your games / Genshin Impact") */
  breadcrumbs?: Crumb[];
  /** Controls shown at the end of the title row, such as sort and filter dropdowns */
  actions?: React.ReactNode;
  /** A control right beside the heading, outside it so it isn't part of the heading's name (a favorite star) */
  titleAside?: React.ReactNode;
  /**
   * "padded" (default) wraps the content in a panel with padding,
   * "flush" in the panel without padding (for row layouts like About),
   * "ground" puts it in the 1,180 px column straight on the parchment (lists of
   * cards and tiles, and pages made of several panels), and
   * "none" renders the content as is, for pages that lay out their own panels.
   */
  panel?: "padded" | "flush" | "ground" | "none";
  /** Decoration behind the page, filling the main area (the Genshin pages' side art) */
  backdrop?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * The layout every page shares (Codex, `.mockups/shell.html`): the top bar,
 * then inside the 1,180 px column the breadcrumbs, the title with a fading gold
 * rule and its actions, the content, and the footer.
 */
export default function PageShell({
  title,
  breadcrumbs,
  actions,
  titleAside,
  panel = "padded",
  backdrop,
  children,
}: PageShellProps) {
  const heading = (
    <h1 className="font-display text-[1.75rem] font-semibold leading-tight tracking-[0.03em] sm:text-title">{title}</h1>
  );
  return (
    <PageFrame backdrop={backdrop}>
      <div className="mx-auto w-full max-w-page px-4 pt-5 sm:px-5 sm:pt-7 lg:px-[30px]">
        {breadcrumbs && breadcrumbs.length > 0 && (
          <nav aria-label="Breadcrumb" className="mb-1.5 flex flex-wrap items-center gap-2 text-[13px] text-muted-foreground">
            {breadcrumbs.map((crumb, i) => (
              <Fragment key={crumb.href}>
                {i > 0 && <span aria-hidden className="ornament h-[5px] w-[5px] rotate-45 bg-line" />}
                <Link href={crumb.href} className="font-semibold text-gold underline-offset-2 hover:underline">
                  {crumb.label}
                </Link>
              </Fragment>
            ))}
          </nav>
        )}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          {titleAside ? (
            <div className="flex min-w-0 flex-wrap items-center gap-3">
              {heading}
              {titleAside}
            </div>
          ) : (
            heading
          )}
          <span aria-hidden className="h-px min-w-10 flex-1 bg-gradient-to-r from-line to-transparent" />
          {actions && <div className="flex flex-wrap items-center gap-2 sm:gap-4">{actions}</div>}
        </div>
      </div>
      {panel === "none" ? (
        <div data-page-content="" className="pb-10">
          {children}
        </div>
      ) : panel === "ground" ? (
        <div data-page-content="" className="mx-auto w-full max-w-page px-4 pb-12 pt-5 sm:px-5 sm:pt-6 lg:px-[30px]">
          {children}
        </div>
      ) : (
        <div data-page-content="" className="mx-auto w-full max-w-page py-4 sm:px-5 sm:py-6 sm:pb-12 lg:px-[30px]">
          <div
            className={cn(
              // overflow-clip, not -hidden: it keeps `sticky` inside the panel working.
              "overflow-clip border-y border-line bg-card text-card-foreground sm:border",
              panel === "padded" && "p-6 sm:p-8"
            )}
          >
            {children}
          </div>
        </div>
      )}
    </PageFrame>
  );
}

/** The top bar and footer with the content centred, for forms and status messages. */
export function CenteredPage({ children }: { children: React.ReactNode }) {
  return (
    <PageFrame>
      <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-12 sm:px-6 lg:px-8">
        {children}
      </div>
    </PageFrame>
  );
}

/**
 * Just the top bar and footer, for pages that draw their own full-width
 * layout (the home page). Everything else should use PageShell or CenteredPage.
 */
export function PageFrame({ backdrop, children }: { backdrop?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      {/* Only visible on keyboard focus: lets keyboard users jump past the top bar. */}
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded-md focus:border-2 focus:border-gold focus:bg-card focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-foreground focus:shadow-pop focus:outline-none"
      >
        Skip to content
      </a>
      <Header />
      <OfflineBanner />
      {/* isolate: a backdrop at -z-10 stays behind the page but above the ground. */}
      <main id="main" tabIndex={-1} className={cn("flex-1 focus:outline-none", backdrop != null && "relative isolate")}>
        {backdrop}
        {children}
      </main>
      <Footer />
    </div>
  );
}
