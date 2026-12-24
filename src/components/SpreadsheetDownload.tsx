"use client";

import { useMemo, useRef, useState } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useGenshinData } from "@/hooks/useGenshinData";
import { getCharacterDetails } from "@/lib/genshin/characterDetails";
import { artifactSetName } from "@/lib/genshin/artifactSets";
import { isTravelerKey } from "@/lib/genshin/equipment";
import { spreadsheetFileName, spreadsheetSheets, type SpreadsheetNames } from "@/lib/genshin/spreadsheet";
import { getWeapon, weaponName } from "@/lib/genshin/weapons";
import { getCharacterRarity } from "@/lib/genshinCharacters";
import { cn, formatCharacterDisplayName } from "@/lib/utils";
import { writeXlsx, type SheetToWrite } from "@/lib/xlsx";

/** How many rows of each sheet the dialog's preview shows. */
const PREVIEW_ROWS = 3;

/**
 * "Download spreadsheet" beside "Upload new export" on the overview (option A
 * from `.mockups/spreadsheet-export.html`), opening a dialog that says what's in
 * the file before saving it, like the wish history's Download, with a preview
 * of each sheet's first rows (preview A). On phones the button says just
 * "Spreadsheet" and shares the row with the upload button.
 */
export default function SpreadsheetDownload() {
  const { data, characterNotes, keepMarks, travelerElement, lastUploadedAt } = useGenshinData();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shown, setShown] = useState(0);
  const button = useRef<HTMLButtonElement>(null);

  // Built when the dialog opens, for the preview and the file alike.
  const sheets = useMemo(() => {
    if (!open || !data) return null;
    const names: SpreadsheetNames = {
      character: formatCharacterDisplayName,
      characterInfo: (key) => ({
        rarity: getCharacterRarity(key),
        element: getCharacterDetails(key)?.element ?? (isTravelerKey(key) ? travelerElement : null),
      }),
      weapon: weaponName,
      weaponInfo: (key) => {
        const weapon = getWeapon(key);
        return { rarity: weapon?.rarity, type: weapon?.type };
      },
      set: artifactSetName,
    };
    return spreadsheetSheets({ data, notes: characterNotes, keepMarks, names });
  }, [open, data, characterNotes, keepMarks, travelerElement]);

  if (!data) return null;
  const fileName = spreadsheetFileName(new Date());
  const rows = (n: number) => `${n.toLocaleString()} ${n === 1 ? "row" : "rows"}`;

  const close = (next: boolean) => {
    // Escape, the X and a click outside also land here; the file is on its way, so stay open.
    if (!next && busy) return;
    if (!next) setError(null);
    setOpen(next);
  };

  const download = async () => {
    if (!sheets) return;
    setBusy(true);
    setError(null);
    try {
      const bytes = await writeXlsx(sheets);
      const url = URL.createObjectURL(
        new Blob([bytes as BlobPart], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = fileName;
      link.click();
      // Some browsers start the download after click() returns, so the address stays valid a moment.
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      // Not `close`: this render's `busy` is still true, which `close` would refuse.
      setOpen(false);
    } catch {
      setError("The spreadsheet couldn't be made in this browser. Try again, or in another browser.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Button
        ref={button}
        size="sm"
        variant="outline"
        className="flex-1 sm:flex-none"
        aria-label="Download spreadsheet"
        onClick={() => setOpen(true)}
      >
        <Download className="mr-1.5 h-4 w-4" aria-hidden="true" />
        <span className="sm:hidden">Spreadsheet</span>
        <span className="hidden sm:inline">Download spreadsheet</span>
      </Button>
      <Dialog open={open} onOpenChange={close}>
        <DialogContent
          className="sm:max-w-[640px]"
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            button.current?.focus();
          }}
        >
          <DialogHeader>
            <DialogTitle>Download a spreadsheet</DialogTitle>
            <DialogDescription>
              An Excel file (.xlsx) of your last upload, with a sheet each for characters, weapons and artifacts. It opens in
              Excel, Google Sheets, Numbers and LibreOffice. It&apos;s for reading and sorting: it can&apos;t be uploaded back
              here, so keep your export file for that.
            </DialogDescription>
          </DialogHeader>
          {sheets && <SheetPreview sheets={sheets} shown={shown} onShow={setShown} />}
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-sm">
            <dt className="text-muted-foreground">Characters</dt>
            <dd>{rows(data.characters.length)}</dd>
            <dt className="text-muted-foreground">Weapons</dt>
            <dd>{rows(data.weapons.length)}</dd>
            <dt className="text-muted-foreground">Artifacts</dt>
            <dd>{rows(data.artifacts.length)}</dd>
            {lastUploadedAt && (
              <>
                <dt className="text-muted-foreground">From</dt>
                <dd>The upload of {lastUploadedAt.toLocaleDateString(undefined, { dateStyle: "medium" })}</dd>
              </>
            )}
            <dt className="text-muted-foreground">File</dt>
            <dd className="break-all">{fileName}</dd>
          </dl>
          {error && (
            <p role="alert" className="text-sm font-bold text-danger-text">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => close(false)} disabled={busy}>
              Cancel
            </Button>
            <Button onClick={download} disabled={busy || !sheets}>
              <Download className="mr-1.5 h-4 w-4" aria-hidden="true" />
              {busy ? "Preparing..." : "Download"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

/**
 * Each sheet's header and first rows, drawn like a spreadsheet (preview A): a
 * white grid with row numbers in both themes, since that's how the file will
 * look, scrolling sideways for the rest of the columns.
 */
function SheetPreview({ sheets, shown, onShow }: { sheets: SheetToWrite[]; shown: number; onShow: (i: number) => void }) {
  const sheet = sheets[shown] ?? sheets[0];
  const [header, ...body] = sheet.rows;
  const cell = "whitespace-nowrap border border-neutral-300 px-2 py-0.5 dark:border-neutral-300";
  const number = "bg-neutral-100 text-center text-neutral-600 dark:bg-neutral-100 dark:text-neutral-600";
  return (
    <div className="min-w-0">
      <p className="mb-1.5 flex flex-wrap justify-between gap-x-2 text-sm font-bold text-ink-2">
        A look at the first rows
        <span className="font-normal text-muted-foreground">Scroll sideways for every column</span>
      </p>
      <div role="group" aria-label="Sheet" className="relative -mb-px flex gap-0.5">
        {sheets.map((s, i) => (
          <button
            key={s.name}
            type="button"
            aria-pressed={i === shown}
            onClick={() => onShow(i)}
            className={cn(
              "border border-line px-2.5 py-1 text-xs font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
              i === shown ? "border-b-card bg-card text-gold" : "bg-background text-muted-foreground hover:text-foreground"
            )}
          >
            {s.name}
          </button>
        ))}
      </div>
      {/* Focusable so keyboard users can scroll it sideways. */}
      <div
        tabIndex={0}
        role="region"
        aria-label={`First ${PREVIEW_ROWS} rows of the ${sheet.name} sheet`}
        className="overflow-x-auto border border-line bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring dark:bg-white"
      >
        <table className="border-collapse font-sans text-xs tabular-nums text-neutral-900 dark:text-neutral-900">
          <thead>
            <tr>
              <th className={cn(cell, number, "w-8")} aria-label="Row" />
              {header.map((h, i) => (
                <th key={i} scope="col" className={cn(cell, "bg-neutral-100 text-left font-bold dark:bg-neutral-100")}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {body.slice(0, PREVIEW_ROWS).map((row, r) => (
              <tr key={r}>
                <td className={cn(cell, number)}>{r + 2}</td>
                {header.map((_, c) => (
                  <td key={c} className={cn(cell, typeof row[c] === "number" && "text-right")}>
                    {row[c] ?? ""}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
