"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AlertCircle, CalendarDays, CheckCircle2, Download } from "lucide-react";
import GenshinShell from "@/components/GenshinShell";
import OfflineNote from "@/components/OfflineNote";
import PageGuide from "@/components/PageGuide";
import PageSkeleton from "@/components/PageSkeleton";
import RequireAuth from "@/components/RequireAuth";
import SignedOutBanner from "@/components/SignedOutBanner";
import BannerHistory from "@/components/BannerHistory";
import PullSavings from "@/components/PullSavings";
import Segmented from "@/components/Segmented";
import { UploadBar, UploadDropZone } from "@/components/UploadArea";
import WishStats from "@/components/WishStats";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import wishItems from "@/data/genshin/wishItems.json";
import { useOfflineLock } from "@/hooks/useOfflineLock";
import { useSampleWishes } from "@/hooks/useSampleWishes";
import { useRememberedState } from "@/hooks/useRememberedState";
import { useWishData } from "@/hooks/useWishData";
import { localDay } from "@/lib/dates";
import { isGameUid, itemLookup, nameLookup, parsePaimon, parseUigfText, toUigf, wishDate, type ParseUigfResult, type Pull, type WishAccount, type WishItem } from "@/lib/genshin/wishes";
import { formatUploadTime, cn } from "@/lib/utils";
import { MAX_XLSX_BYTES, readXlsx, XlsxLimitError } from "@/lib/xlsx";

// /genshin/wishes: the wish tracker (Phase 5; picks 1A 2A 3A 4A 5B from
// .mockups/wishes.html). Imports UIGF .json and paimon.moe .xlsx files,
// merges them into the saved history, and shows each banner's pity. Download
// saves the whole history as a UIGF v4 file (picks 2A and 3A from
// .mockups/wish-additions.html: a button in the import bar, and a dialog that
// asks for the UID each time when none is saved, as with paimon.moe imports).

const ITEMS = wishItems.items as Record<string, WishItem>;
const lookupId = itemLookup(ITEMS);
const lookupName = nameLookup(ITEMS);
const n = (value: number) => value.toLocaleString("en-US");
const wishes = (count: number) => `${n(count)} ${count === 1 ? "wish" : "wishes"}`;

export default function WishesPage() {
  return (
    <RequireAuth skeleton="cards" signedOut={<SampleWishes />}>
      <Wishes />
    </RequireAuth>
  );
}

const yearLink = (
  <Button asChild size="sm">
    <Link href="/genshin/wishes/year">
      <CalendarDays className="mr-1.5 h-4 w-4" />
      Year in review
    </Link>
  </Button>
);

const HOW_TO = (
  <>
    <li>
      On <b>paimon.moe</b>, export your wish history to Excel. It saves a .xlsx file.
    </li>
    <li>
      Or use a wish history tool that exports <b>UIGF</b>, such as Snap Hutao, and save a .json file.
    </li>
    <li>
      Drop that file above, or choose it with the link. You can import again any time. Only new wishes are added, and older ones
      stay even after the game stops showing them.
    </li>
  </>
);

const XLSX_LIMIT_ERROR =
  "This Excel file is too large for a wish history export. Check that you chose the paimon.moe file, or export it again and import the new file.";

/** Reads a dropped or chosen file: a paimon.moe .xlsx or a UIGF .json. */
async function readWishFile(file: File): Promise<ParseUigfResult> {
  if (file.name.toLowerCase().endsWith(".xlsx")) {
    if (file.size > MAX_XLSX_BYTES) {
      return { ok: false, error: XLSX_LIMIT_ERROR };
    }
    try {
      return parsePaimon(await readXlsx(new Uint8Array(await file.arrayBuffer())), lookupName);
    } catch (error) {
      if (error instanceof XlsxLimitError) {
        return { ok: false, error: XLSX_LIMIT_ERROR };
      }
      console.error("Reading the Excel file failed:", error);
      return { ok: false, error: "This Excel file couldn't be read. Export it again from paimon.moe and import the new file." };
    }
  }
  if (!file.name.toLowerCase().endsWith(".json")) {
    return { ok: false, error: "Choose a paimon.moe Excel file (.xlsx) or a UIGF wish history file (.json)." };
  }
  return parseUigfText(await file.text(), lookupId);
}

function Wishes() {
  const { wishes: saved, loading, loadError, importPulls, savings, updateSavings, savingsError, savingsVersion } = useWishData();
  const lock = useOfflineLock();
  const [error, setError] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [done, setDone] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [choices, setChoices] = useState<WishAccount[] | null>(null);
  const [picked, setPicked] = useState(0);
  const [downloading, setDownloading] = useState(false);
  const downloadButton = useRef<HTMLButtonElement>(null);

  if (loading) return <PageSkeleton kind="cards" />;

  const importAccount = async (account: WishAccount, fileWarnings: string[]) => {
    setSaving(true);
    try {
      const result = await importPulls(account.uid, account.pulls);
      setError(null);
      setWarnings(fileWarnings);
      setDone(
        result.added === 0
          ? "No new wishes. Everything in this file was already saved."
          : `${wishes(result.added)} added. ${
              result.inFile > result.added
                ? `${n(result.inFile - result.added)} ${result.inFile - result.added === 1 ? "was" : "were"} already saved. `
                : ""
            }You now have ${wishes(result.total)}.`
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setWarnings([]);
    } finally {
      setSaving(false);
    }
  };

  const handleFile = async (file: File) => {
    setDone(null);
    const result = await readWishFile(file);
    if (!result.ok) {
      setError(result.error);
      setWarnings([]);
      return;
    }
    if (result.accounts.length > 1) {
      setPicked(0);
      setChoices(result.accounts);
      setWarnings(result.warnings);
      return;
    }
    await importAccount(result.accounts[0], result.warnings);
  };

  const errorTitle = error ? "Import failed" : "Couldn't load your wish history";
  const errorMessage = error ?? (loadError ? `Your saved wishes couldn't be opened. ${loadError}` : null);
  const pulls = saved?.pulls ?? [];
  const accept = ".json,.xlsx,application/json,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  const inputLabel = "Import a wish history file (.xlsx or .json)";

  return (
    <GenshinShell
      title="Wishes"
      panel="ground"
      actions={<PageGuide page="wishes" state={pulls.length > 0 ? "data" : "empty"} canPoint={pulls.length > 0} />}
    >
      <div className="mb-6 space-y-4 empty:hidden">
        {done && (
          <Alert className="fade-up rounded-none border-l-[3px] border-l-gold [&>svg]:text-gold">
            <CheckCircle2 className="h-4 w-4" />
            <AlertTitle>Import complete</AlertTitle>
            <AlertDescription>{done}</AlertDescription>
          </Alert>
        )}
        {errorMessage && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>{errorTitle}</AlertTitle>
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>
        )}
        {warnings.length > 0 && (
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Imported with some wishes skipped</AlertTitle>
            <AlertDescription>
              <ul className="list-disc pl-5">
                {warnings.map((warning) => (
                  <li key={warning}>{warning}</li>
                ))}
              </ul>
            </AlertDescription>
          </Alert>
        )}
      </div>

      {pulls.length > 0 ? (
        <>
          <div className="mb-6">
            <UploadBar
              onFile={handleFile}
              disabled={saving}
              accept={accept}
              inputLabel={inputLabel}
              lastUploadedAt={saved?.lastImportedAt ?? null}
              buttonLabel="Import a newer export"
              actions={
                <>
                  <Button ref={downloadButton} size="sm" variant="outline" onClick={() => setDownloading(true)}>
                    <Download className="mr-1.5 h-4 w-4" />
                    Download
                  </Button>
                  {yearLink}
                </>
              }
              info={
                <>
                  {saved?.lastImportedAt && `Last import ${formatUploadTime(saved.lastImportedAt)} · `}
                  {wishes(pulls.length)} since {wishDate(pulls[0].time)}
                  {saved?.gameUid && ` · UID ${saved.gameUid}`}
                </>
              }
            />
          </div>
          <WishViews pulls={pulls} uid={saved?.gameUid ?? ""} savings={{ savings, updateSavings, savingsError, savingsVersion }} />
          <DownloadDialog
            open={downloading}
            onOpenChange={setDownloading}
            pulls={pulls}
            savedUid={saved?.gameUid ?? ""}
            returnFocus={downloadButton}
          />
        </>
      ) : (
        <UploadDropZone
          onFile={handleFile}
          disabled={saving}
          accept={accept}
          inputLabel={inputLabel}
          title="Import your wish history"
          format="paimon.moe .xlsx or UIGF .json"
          howToTitle="How do I export my wish history?"
          howTo={HOW_TO}
        />
      )}

      <Dialog open={choices !== null} onOpenChange={(open) => !open && setChoices(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Choose an account</DialogTitle>
            <DialogDescription>
              This file has wish history for {choices?.length} game accounts. Which one is yours to import?
            </DialogDescription>
          </DialogHeader>
          <fieldset className="space-y-2">
            <legend className="sr-only">Game account</legend>
            {choices?.map((account, i) => (
              <label
                key={account.uid}
                className={cn(
                  "flex cursor-pointer items-start gap-3 border border-line p-3 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
                  i === picked && "border-gold bg-accent shadow-[inset_3px_0_0_hsl(var(--gold))]"
                )}
              >
                <input
                  type="radio"
                  name="wish-account"
                  checked={i === picked}
                  onChange={() => setPicked(i)}
                  className="mt-1 h-4 w-4 shrink-0 accent-[hsl(var(--gold))]"
                />
                <span>
                  <span className="block font-semibold">UID {account.uid}</span>
                  <span className="block text-xs text-muted-foreground">
                    {wishes(account.pulls.length)} · {wishDate(account.pulls[0].time)} to {wishDate(account.pulls.at(-1)!.time)}
                  </span>
                </span>
              </label>
            ))}
          </fieldset>
          <p className="text-xs text-muted-foreground">
            Only one account&apos;s wishes are kept for now.
          </p>
          <OfflineNote lock={lock} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setChoices(null)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                const account = choices?.[picked];
                setChoices(null);
                if (account) void importAccount(account, warnings);
              }}
              {...lock.control}
            >
              Import
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </GenshinShell>
  );
}

/**
 * Saves the history as a UIGF v4 file. UIGF needs the UID, which paimon.moe
 * files don't have, so with none saved the dialog asks for it (and doesn't keep it).
 */
function DownloadDialog({
  open,
  onOpenChange,
  pulls,
  savedUid,
  returnFocus,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pulls: Pull[];
  savedUid: string;
  /** The button that opened it, which gets focus back when it closes. */
  returnFocus: RefObject<HTMLButtonElement | null>;
}) {
  const [typed, setTyped] = useState("");
  const [tried, setTried] = useState(false);
  const uid = savedUid || typed.trim();
  const valid = isGameUid(uid);
  const fileName = `gacha-savior-wishes-${valid ? uid : "UID"}-${localDay(new Date())}.json`;

  const close = (next: boolean) => {
    if (!next) setTried(false);
    onOpenChange(next);
  };

  const download = () => {
    if (!valid) {
      setTried(true);
      return;
    }
    const file = toUigf(uid, pulls, { name: "Gacha Savior", version: process.env.SITE_VERSION ?? "", exportedAt: new Date() });
    const url = URL.createObjectURL(new Blob([JSON.stringify(file, null, 2)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(url);
    close(false);
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          returnFocus.current?.focus();
        }}
      >
        <DialogHeader>
          <DialogTitle>Download your wish history</DialogTitle>
          <DialogDescription>
            A UIGF v4 file (.json) with every wish saved here. Other wish trackers can import it, and so can this site.
          </DialogDescription>
        </DialogHeader>
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-sm">
          <dt className="text-muted-foreground">Wishes</dt>
          <dd>
            {wishes(pulls.length)}, {wishDate(pulls[0].time)} to {wishDate(pulls.at(-1)!.time)}
          </dd>
          {savedUid && (
            <>
              <dt className="text-muted-foreground">UID</dt>
              <dd>{savedUid}</dd>
            </>
          )}
          <dt className="text-muted-foreground">File</dt>
          <dd className="break-all">{fileName}</dd>
        </dl>
        {!savedUid && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              download();
            }}
          >
            <label htmlFor="wish-uid" className="mb-1 block text-sm font-semibold">
              Your UID
            </label>
            <Input
              id="wish-uid"
              inputMode="numeric"
              autoComplete="off"
              placeholder="9 or 10 digits"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              aria-invalid={tried && !valid}
              aria-describedby="wish-uid-help"
            />
            <p id="wish-uid-help" className="mt-1 text-xs text-muted-foreground">
              {tried && !valid ? (
                <span className="font-bold text-danger-text">Enter your UID: 9 or 10 digits. </span>
              ) : null}
              paimon.moe files don&apos;t include it, and UIGF needs it. Find it in the bottom right corner of the game.
            </p>
          </form>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => close(false)}>
            Cancel
          </Button>
          <Button onClick={download}>
            <Download className="mr-1.5 h-4 w-4" />
            Download
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

type WishView = "history" | "banners" | "savings";

/** The view a link asks for with `?view=`, or null. */
function useAskedView(): WishView | null {
  // Not `window.location`, which still has the last page's address while a pressed link opens this one.
  const view = useSearchParams().get("view");
  return view === "history" || view === "banners" || view === "savings" ? view : null;
}

/** The made-up test history's UID (an Asia server one), for placing its wishes on banners. */
const SAMPLE_UID = "800000001";

/**
 * The History / Banners / Pull savings switch under the import bar (Phase 10
 * steps 4 and 7, from .mockups/banners-view.html and pull-savings.html).
 * Signed in, Pull savings keeps its inputs with the account (`savings`);
 * the signed-out sample leaves it out, so they last only while the view is open.
 * The view is remembered for the browser tab (`wishes:view`). A link's `?view=`
 * wins over that when the page opens, then leaves the address, so a reload keeps
 * the view the player picked since.
 */
function WishViews({
  pulls,
  uid,
  savings,
}: {
  pulls: Pull[];
  uid: string;
  savings?: Pick<ReturnType<typeof useWishData>, "savings" | "updateSavings" | "savingsError" | "savingsVersion">;
}) {
  const asked = useAskedView();
  const [view, setView] = useRememberedState<WishView>("wishes:view", "history", "tab", asked);
  useEffect(() => {
    const url = new URL(window.location.href);
    if (!url.searchParams.has("view")) return;
    url.searchParams.delete("view");
    window.history.replaceState(null, "", url);
  }, []);
  return (
    <>
      <Segmented
        label="View"
        guideTarget="wishes-views"
        className="mb-5"
        value={view}
        onChange={setView}
        options={[
          { value: "history", label: "History" },
          { value: "banners", label: "Banners" },
          { value: "savings", label: "Pull savings" },
        ]}
      />
      {view === "history" ? (
        <WishStats pulls={pulls} />
      ) : view === "banners" ? (
        <BannerHistory pulls={pulls} uid={uid} />
      ) : (
        <PullSavings
          key={savings?.savingsVersion}
          pulls={pulls}
          initial={savings?.savings ?? null}
          onChange={savings?.updateSavings}
          saveError={savings?.savingsError}
        />
      )}
    </>
  );
}

/** Signed out: the made-up test history, so visitors can see what the page does. */
function SampleWishes() {
  const pulls = useSampleWishes();

  return (
    <GenshinShell title="Wishes" panel="ground" actions={<PageGuide page="wishes" state="signedOut" canPoint />}>
      <SignedOutBanner>
        This is a made-up wish history. Log in to import your own. The game only shows six months, but wishes you import stay here.
      </SignedOutBanner>
      {pulls === null ? (
        <p className="text-sm text-muted-foreground" aria-busy="true">
          Loading the sample…
        </p>
      ) : (
        pulls.length > 0 && (
          <>
            <div className="mb-4 flex justify-end">
              {yearLink}
            </div>
            <WishViews pulls={pulls} uid={SAMPLE_UID} />
          </>
        )
      )}
    </GenshinShell>
  );
}
