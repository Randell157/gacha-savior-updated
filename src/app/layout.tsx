import { Metadata } from "next";
import { AuthProvider } from "@/contexts/AuthContext";
import { GenshinDataProvider } from "@/contexts/GenshinDataContext";
import { WishDataProvider } from "@/contexts/WishDataContext";
import { ThemeProvider } from "@/components/ThemeControls";
import { Cinzel, Marcellus, Nunito_Sans, Oswald } from "next/font/google";
import "./globals.css";

// The Codex fonts (docs/DESIGN_SYSTEM.md): Cinzel for headings, Nunito Sans for everything else.
// next/font serves them from the site; Tailwind's font-display and font-sans read the variables.
const display = Cinzel({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-display" });
const sans = Nunito_Sans({ subsets: ["latin"], variable: "--font-sans" });
// Heading fonts for the Star Rail and ZZZ game themes (a development-only preview for now). Not preloaded: the browser
// fetches one only when a page uses that theme.
const hsr = Marcellus({ subsets: ["latin"], weight: "400", variable: "--font-hsr", preload: false });
const zzz = Oswald({ subsets: ["latin"], weight: ["500", "600"], variable: "--font-zzz", preload: false });

export const metadata: Metadata = {
  // Pages are client components, so each route's title comes from a small
  // layout.tsx next to its page.tsx.
  title: { default: "Gacha Savior", template: "%s · Gacha Savior" },
  description: "Gacha Savior Website",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    // next-themes sets the theme class on <html> before React hydrates.
    <html lang="en" suppressHydrationWarning>
      <body className={`${display.variable} ${sans.variable} ${hsr.variable} ${zzz.variable} font-sans antialiased`}>
        <ThemeProvider>
          <AuthProvider>
            <GenshinDataProvider><WishDataProvider>{children}</WishDataProvider></GenshinDataProvider>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
