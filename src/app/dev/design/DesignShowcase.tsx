"use client";

import Image from "next/image";
import { useState } from "react";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ThemeChoice } from "@/components/ThemeControls";

type Theme = "light" | "dark";

// Hex values for the labels; the real values live in globals.css.
const SURFACES: { name: string; token: string; light: string; dark: string; className: string }[] = [
  { name: "Ground", token: "--background", light: "#ebe3d1", dark: "#13111a", className: "bg-background" },
  { name: "Panel", token: "--card", light: "#f7f1e3", dark: "#1c1925", className: "bg-card" },
  { name: "Muted", token: "--muted", light: "#e4dbc6", dark: "#24202e", className: "bg-muted" },
  { name: "Accent", token: "--accent", light: "#e2d7bd", dark: "#2a2534", className: "bg-accent" },
  { name: "Top bar", token: "--rail", light: "#2a2218", dark: "#0c0a10", className: "bg-rail" },
  { name: "Primary", token: "--primary", light: "#33291d", dark: "#d8b66c", className: "bg-primary" },
  { name: "Destructive", token: "--destructive", light: "#9e3526", dark: "#9e3526", className: "bg-destructive" },
  { name: "Line", token: "--line", light: "#b89a5c", dark: "#7a6339", className: "bg-line" },
  { name: "Input", token: "--input", light: "#937a49", dark: "#87703f", className: "bg-input" },
  { name: "Gold", token: "--gold", light: "#6e521a", dark: "#d8b66c", className: "bg-gold" },
];

const TEXTS: { name: string; className: string }[] = [
  { name: "Ink (foreground)", className: "text-foreground" },
  { name: "Ink 2", className: "text-ink-2" },
  { name: "Muted", className: "text-muted-foreground" },
  { name: "Gold", className: "text-gold" },
  { name: "Danger", className: "text-danger-text" },
];

const ELEMENTS = [
  { el: "pyro", name: "Hu Tao", file: "Hu_Tao_Icon.png" },
  { el: "hydro", name: "Furina", file: "Furina_Icon.png" },
  { el: "anemo", name: "Xiao", file: "Xiao_Icon.png" },
  { el: "electro", name: "Raiden Shogun", file: "Raiden_Shogun_Icon.png" },
  { el: "dendro", name: "Nahida", file: "Nahida_Icon.png" },
  { el: "cryo", name: "Ganyu", file: "Ganyu_Icon.png" },
  { el: "geo", name: "Zhongli", file: "Zhongli_Icon.png" },
] as const;

const SPACING = [1, 2, 3, 4, 6, 8, 12];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-3">
      <h3 className="section-title">{title}</h3>
      {children}
    </section>
  );
}

function TopBarSample() {
  const items = ["Overview", "Characters", "Weapons", "Artifacts", "Planner", "Wishes"];
  return (
    <div
      tabIndex={0}
      role="region"
      aria-label="Top bar sample"
      className="flex h-16 items-center gap-4 overflow-x-auto border-b border-rail-line bg-rail px-4 text-rail-foreground"
    >
      <span className="flex shrink-0 items-center gap-2.5 font-display text-sm font-semibold tracking-[0.06em]">
        <span className="grid h-6 w-6 rotate-45 place-items-center border-[1.5px] border-rail-gold">
          <span className="-rotate-45 text-[10px] text-rail-gold">GS</span>
        </span>
        Gacha Savior
      </span>
      <span className="flex h-full items-center">
        {items.map((item, i) => (
          <span key={item} className="relative flex h-full items-center">
            {i > 0 && <span aria-hidden className="h-[5px] w-[5px] rotate-45 bg-rail-line" />}
            <span className={`relative flex h-full items-center whitespace-nowrap px-3 text-sm ${i === 0 ? "text-rail-foreground" : "text-rail-muted"}`}>
              {item}
              {i === 0 && <span aria-hidden className="absolute bottom-2 left-1/2 h-[7px] w-[7px] -translate-x-1/2 rotate-45 bg-rail-gold" />}
            </span>
          </span>
        ))}
      </span>
    </div>
  );
}

function ThemeColumn({ theme }: { theme: Theme }) {
  const [tab, setTab] = useState("characters");
  return (
    <div className={`${theme} grid content-start gap-8 bg-background p-5 text-foreground sm:p-6`}>
      <h2 className="font-display text-title font-semibold">{theme === "light" ? "Light: parchment" : "Dark: night"}</h2>

      <Section title="Surfaces">
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {SURFACES.map((s) => (
            <li key={s.token} className="flex items-center gap-2.5 text-sm">
              <span className={`h-9 w-9 shrink-0 border border-line ${s.className}`} />
              <span>
                <b className="block font-semibold">{s.name}</b>
                <span className="text-xs text-muted-foreground">{s[theme]}</span>
              </span>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Text">
        <div className="frame grid gap-1.5">
          {TEXTS.map((t) => (
            <p key={t.name} className={`text-sm ${t.className}`}>
              {t.name}: the quick brown fox jumps over the lazy dog
            </p>
          ))}
        </div>
      </Section>

      <Section title="Type scale">
        <div className="grid gap-2">
          <p className="font-display text-hero font-semibold">Hero, Cinzel 44</p>
          <p className="font-display text-title font-semibold">Title, Cinzel 34</p>
          <p className="section-title">Section, Cinzel 16 with a rule</p>
          <p className="text-base">Body, Nunito Sans 16. Your roster, gear and builds in one place.</p>
          <p className="text-sm">Small, Nunito Sans 14, for tables and controls.</p>
          <p className="text-xs text-muted-foreground">Caption, Nunito Sans 12, muted.</p>
          <p className="text-sm tabular-nums">Numbers line up: 1,717 · 336 · 91</p>
        </div>
      </Section>

      <Section title="Top bar">
        <TopBarSample />
      </Section>

      <Section title="Frame and ledger">
        <div className="frame grid gap-3">
          <p className="font-display text-lg font-semibold">Summary panel</p>
          <p className="text-sm text-ink-2">A double gold line: the outer border and an inner one 6 px in.</p>
          <table className="ledger">
            <thead>
              <tr>
                <th scope="col">Sample row</th>
                <th scope="col">Before</th>
                <th scope="col">After</th>
              </tr>
            </thead>
            <tbody>
              <tr><td>Furina, level</td><td>80</td><td>90</td></tr>
              <tr><td>Nahida, constellation</td><td>C0</td><td>C2</td></tr>
              <tr><td>Artifacts</td><td>1,702</td><td>1,717</td></tr>
            </tbody>
          </table>
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>shadcn Table</TableHead>
              <TableHead>Level</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow><TableCell>Zhongli</TableCell><TableCell>90</TableCell></TableRow>
            <TableRow><TableCell>Xiao</TableCell><TableCell>80</TableCell></TableRow>
          </TableBody>
        </Table>
      </Section>

      <Section title="Elements">
        <ul className="grid grid-cols-4 gap-3 sm:grid-cols-7">
          {ELEMENTS.map((e) => (
            <li key={e.el} className={`el-${e.el} text-center`}>
              <div className="el-glow relative aspect-square overflow-hidden rounded-br-[14px] border border-line">
                <Image src={`/character-portraits/${e.file}`} alt="" width={96} height={96} className="h-full w-full object-contain" />
                <span aria-hidden className="el-pip absolute left-1.5 top-1.5" />
              </div>
              <p className="mt-1.5 text-xs font-semibold">{e.name}</p>
              <p className="text-el text-xs font-bold capitalize">{e.el}</p>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Rarity and constellations">
        <div className="flex flex-wrap gap-4 text-sm">
          {(["5", "4", "3"] as const).map((r) => (
            <span key={r} className="flex items-center gap-2">
              <span className={`h-9 w-9 border-2 bg-card ${r === "5" ? "border-rarity-5" : r === "4" ? "border-rarity-4" : "border-rarity-3"}`} />
              <span className={`font-bold ${r === "5" ? "text-rarity-5-text" : r === "4" ? "text-rarity-4-text" : "text-rarity-3-text"}`}>
                {r}★
              </span>
            </span>
          ))}
        </div>
        <div className="grid max-w-xs gap-1">
          <p className="text-xs text-muted-foreground">Constellation 2 of 6</p>
          <div className="constellation" role="img" aria-label="Constellation 2 of 6">
            {Array.from({ length: 6 }, (_, i) => (
              <span key={i} className="contents">
                {i > 0 && <s />}
                <i data-on={i < 2 ? "" : undefined} />
              </span>
            ))}
          </div>
        </div>
        <p className="flex items-center gap-2 text-sm">
          <span className="diamond" aria-hidden /> The diamond, the only ornament
        </p>
      </Section>

      <Section title="Buttons">
        <div className="flex flex-wrap gap-2">
          <Button>Upload export</Button>
          <Button variant="outline">Outline</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="link">Link</Button>
          <Button variant="destructive">Delete</Button>
          <Button disabled>Disabled</Button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm">Small</Button>
          <Button size="lg">Large</Button>
          <Button size="icon" variant="outline" aria-label="Search">
            <Search className="h-4 w-4" />
          </Button>
        </div>
      </Section>

      <Section title="Form controls">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1.5 text-sm font-semibold">
            Username
            <Input placeholder="traveler" />
          </label>
          <div className="grid gap-1.5 text-sm font-semibold">
            <span id={`sort-${theme}`}>Sort by</span>
            <Select defaultValue="level">
              <SelectTrigger aria-labelledby={`sort-${theme}`}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="level">Level</SelectItem>
                <SelectItem value="rarity">Rarity</SelectItem>
                <SelectItem value="name">Name</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList>
            <TabsTrigger value="characters">Characters</TabsTrigger>
            <TabsTrigger value="weapons">Weapons</TabsTrigger>
            <TabsTrigger value="artifacts">Artifacts</TabsTrigger>
          </TabsList>
          <TabsContent value="characters" className="text-sm text-ink-2">Tab panel: characters.</TabsContent>
          <TabsContent value="weapons" className="text-sm text-ink-2">Tab panel: weapons.</TabsContent>
          <TabsContent value="artifacts" className="text-sm text-ink-2">Tab panel: artifacts.</TabsContent>
        </Tabs>
      </Section>

      <Section title="Cards, alerts and loading">
        <Card>
          <CardHeader>
            <CardTitle className="font-display">Card</CardTitle>
            <CardDescription>A plain panel with a single gold line.</CardDescription>
          </CardHeader>
          <CardContent className="text-sm">Use a frame instead when it sums something up.</CardContent>
        </Card>
        <Alert>
          <AlertTitle>Upload finished</AlertTitle>
          <AlertDescription>91 characters, 336 weapons and 1,717 artifacts.</AlertDescription>
        </Alert>
        <Alert variant="destructive">
          <AlertTitle>That file isn&apos;t a GOOD export</AlertTitle>
          <AlertDescription>Export again from Inventory Kamera or Irminsul, then upload the .json file.</AlertDescription>
        </Alert>
        <div className="grid gap-2">
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-4 w-1/2" />
        </div>
      </Section>

      <Section title="Radius and spacing">
        <div className="flex flex-wrap items-end gap-4 text-xs text-muted-foreground">
          {[
            ["none", "rounded-none"],
            ["sm 1px", "rounded-sm"],
            ["md 3px", "rounded-md"],
            ["lg 5px", "rounded-lg"],
          ].map(([label, cls]) => (
            <span key={label} className="grid justify-items-center gap-1">
              <span className={`h-10 w-10 border border-input bg-card ${cls}`} />
              {label}
            </span>
          ))}
        </div>
        <ul className="grid gap-1 text-xs text-muted-foreground">
          {SPACING.map((n) => (
            <li key={n} className="flex items-center gap-2">
              <span className="w-12">{n * 4} px</span>
              <span className="h-2 bg-gold" style={{ width: n * 4 }} />
            </li>
          ))}
        </ul>
      </Section>
    </div>
  );
}

export default function DesignShowcase() {
  const [replay, setReplay] = useState(0);
  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="mx-auto grid max-w-page gap-6 px-4 py-8 sm:px-8">
        <header className="grid gap-2">
          <p className="text-xs font-semibold text-muted-foreground">Development only, not linked</p>
          <h1 className="font-display text-title font-semibold">Codex design system</h1>
          <p className="max-w-2xl text-sm text-ink-2">
            Every token and restyled component, in both themes side by side. Written up in docs/DESIGN_SYSTEM.md. Menus,
            dialogs and popovers open outside the columns, so they follow the site theme chosen here.
          </p>
        </header>

        <section className="frame grid gap-4" aria-labelledby="site-theme">
          <h2 id="site-theme" className="section-title">Follows the site theme</h2>
          <ThemeChoice />
          <div className="flex flex-wrap gap-2">
            <Dialog>
              <DialogTrigger asChild>
                <Button variant="outline">Open dialog</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle className="font-display">Delete wish history?</DialogTitle>
                  <DialogDescription>This removes every saved wish. Your account and uploads stay.</DialogDescription>
                </DialogHeader>
                <div className="flex justify-end gap-2">
                  <Button variant="outline">Cancel</Button>
                  <Button variant="destructive">Delete</Button>
                </div>
              </DialogContent>
            </Dialog>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline">Open menu</Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <DropdownMenuLabel>Account</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem>Profile</DropdownMenuItem>
                <DropdownMenuItem>Log out</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline">Open popover</Button>
              </PopoverTrigger>
              <PopoverContent className="text-sm">Crit Value is Crit Rate × 2 + Crit DMG.</PopoverContent>
            </Popover>
            <Button variant="secondary" onClick={() => setReplay((n) => n + 1)}>
              Replay motion
            </Button>
          </div>
          <p key={replay} className="fade-up text-sm text-ink-2">
            Motion: new text rises 6 px and fades in over 180 ms; with reduce motion on, it only fades.
          </p>
        </section>

        <div className="grid overflow-hidden border border-line lg:grid-cols-2">
          <ThemeColumn theme="light" />
          <ThemeColumn theme="dark" />
        </div>
      </div>
    </main>
  );
}
