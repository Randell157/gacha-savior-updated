import type { Metadata, Viewport } from "next";
import { AuthProvider } from "@/contexts/AuthContext";
import { GenshinDataProvider } from "@/contexts/GenshinDataContext";
import { WishDataProvider } from "@/contexts/WishDataContext";
import { ThemeProvider } from "@/components/ThemeControls";
import { InstallAppListener } from "@/components/InstallApp";
import { LoggingOut } from "@/components/LogOut";
import { OfflineAnnouncer } from "@/components/OfflineBanner";
import OfflineErrorBoundary from "@/components/OfflineErrorBoundary";
import ServiceWorker from "@/components/ServiceWorker";
import { Cinzel, Marcellus, Nunito_Sans, Oswald } from "next/font/google";
import { SITE_URL } from "@/lib/siteUrl";
import "./globals.css";

// The Codex fonts (docs/DESIGN_SYSTEM.md): Cinzel for headings, Nunito Sans for everything else.
// next/font serves them from the site; Tailwind's font-display and font-sans read the variables.
const display = Cinzel({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-display" });
const sans = Nunito_Sans({ subsets: ["latin"], variable: "--font-sans" });
// Heading fonts for the Star Rail and ZZZ game themes (a development-only preview for now). Not preloaded: the browser
// fetches one only when a page uses that theme.
const hsr = Marcellus({ subsets: ["latin"], weight: "400", variable: "--font-hsr", preload: false });
const zzz = Oswald({ subsets: ["latin"], weight: ["500", "600"], variable: "--font-zzz", preload: false });

const HOME_DESCRIPTION =
  "Track your Genshin Impact account: characters, weapons, artifacts and wish history. Plan materials and check if you're ready for endgame.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  // Pages are client components, so each route's title comes from a small
  // layout.tsx next to its page.tsx.
  title: { default: "Gacha Savior", template: "%s · Gacha Savior" },
  description: HOME_DESCRIPTION,
  openGraph: {
    type: "website",
    siteName: "Gacha Savior",
  },
  twitter: {
    card: "summary_large_image",
  },
  appleWebApp: {
    capable: true,
    title: "Gacha Savior",
    statusBarStyle: "black",
  },
};

// Matches the dark top bar (--rail) in both themes so installed window chrome blends into the header.
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#2a2218" },
    { media: "(prefers-color-scheme: dark)", color: "#0c0a10" },
  ],
};

// Captures beforeinstallprompt/appinstalled before React hydrates, since fast or cached loads
// can fire beforeinstallprompt before InstallAppListener mounts.
const INSTALL_CAPTURE_SCRIPT =
  '(function(){window.__gsInstallHooked=true;window.addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.__gsInstallPrompt=e;window.__gsInstalled=false;if(window.__gsInstallNotify)window.__gsInstallNotify();});window.addEventListener("appinstalled",function(){window.__gsInstallPrompt=null;window.__gsInstalled=true;if(window.__gsInstallNotify)window.__gsInstallNotify();});})();';

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    // next-themes sets the theme class on <html> before React hydrates.
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: INSTALL_CAPTURE_SCRIPT }} />
      </head>
      <body className={`${display.variable} ${sans.variable} ${hsr.variable} ${zzz.variable} font-sans antialiased`}>
        <ThemeProvider>
          <InstallAppListener />
          <ServiceWorker />
          <AuthProvider>
            <GenshinDataProvider>
              <WishDataProvider>
                <OfflineErrorBoundary>{children}</OfflineErrorBoundary>
                <OfflineAnnouncer />
                <LoggingOut />
              </WishDataProvider>
            </GenshinDataProvider>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
