"use client";
import { useAuth } from "@/contexts/AuthContext";
import { useRef, useState } from "react";
import Genshin from "@/components/Genshin";
import QuickGuide from "@/components/QuickGuide";
import { useOffline } from "@/hooks/useConnection";
import { shouldOpenGuide } from "@/lib/guide";
import GenshinShell from "@/components/GenshinShell";
import RequireAuth from "@/components/RequireAuth";
import SpreadsheetDownload from "@/components/SpreadsheetDownload";
import { UploadBar, UploadDropZone } from "@/components/UploadArea";
import UploadChanges from "@/components/UploadChanges";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { useGenshinData } from "@/hooks/useGenshinData";
import { dayOneDay, readDatesFile } from "@/lib/genshin/ownedDates";
import DayOneSeal from "@/components/DayOneSeal";
import { parseGood, parseGoodText } from "@/lib/genshin/parseGood";
import { getCharacterRarity } from "@/lib/genshinCharacters";
import type { GenshinData } from "@/lib/genshin/types";
import { noUploadChanges, uploadChanges, type UploadChanges as Changes } from "@/lib/genshin/uploadChanges";

export default function GenshinOverviewPage() {
  return (
    <RequireAuth skeleton="dashboard">
      <GenshinOverview />
    </RequireAuth>
  );
}

/** "98 owned dates" */
const datesText = (n: number) => `${n.toLocaleString()} owned date${n === 1 ? "" : "s"}`;

/** The dates-only file's skipped entries, as warnings */
function datesWarnings(unknown: string[], badDays: number) {
  return [
    unknown.length
      ? `${unknown.length} date${unknown.length === 1 ? " was for a character" : "s were for characters"} the site doesn't know yet: ${unknown.join(", ")}. Upload the file again after the site is updated for new characters to add ${unknown.length === 1 ? "it" : "them"}.`
      : "",
    badDays
      ? `${badDays} date${badDays === 1 ? " wasn't a real day" : "s weren't real days"} between Sep 27, 2020 and today, so ${badDays === 1 ? "it was" : "they were"} left out.`
      : "",
  ].filter(Boolean);
}

/** "91 characters, 336 weapons and 1,717 artifacts" */
function describeCounts(data: GenshinData) {
  const n = (count: number, word: string) => `${count.toLocaleString()} ${count === 1 ? word.slice(0, -1) : word}`;
  return `${n(data.characters.length, "characters")}, ${n(data.weapons.length, "weapons")} and ${n(data.artifacts.length, "artifacts")}`;
}

function GenshinOverview() {
  const { user, error: authError } = useAuth();
  const offline = useOffline();
  const {
    data: genshinData,
    showcases,
    setShowcases,
    shownSaveFailed,
    previousBuilds,
    showcaseOptions,
    setShowcaseOptions,
    travelerElement,
    loadError,
    lastUploadedAt,
    migratedFromLocal,
    save,
    addOwnedDates,
    ownedDates,
  } = useGenshinData();
  // The Quick guide opens by itself once, for an account with nothing uploaded. Decided when this
  // mounts, which `RequireAuth` only does once the saved data has finished loading.
  const [guideOpen, setGuideOpen] = useState(
    () => !!user && !authError && shouldOpenGuide(user.uid, { hasData: !!genshinData, loadError, offline })
  );
  /** The button that replayed the guide; none when it opened by itself */
  const guideButton = useRef<HTMLButtonElement | null>(null);
  // The Day One Player seal: Amber's Character Archive date on the game's first day.
  const dayOne = genshinData ? dayOneDay(ownedDates) : null;
  const [fileError, setFileError] = useState<string | null>(null);
  const [fileWarnings, setFileWarnings] = useState<string[]>([]);
  const [savedSummary, setSavedSummary] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  // What the last upload changed, shown once; null after a first upload or when closed.
  const [changes, setChanges] = useState<{ changes: Changes; comparedWith: Date | null } | null>(null);

  const fail = (message: string, warnings: string[] = []) => {
    setFileError(message);
    setFileWarnings(warnings);
  };
  const saveFailed = (error: unknown) =>
    fail(`Your file was read, but it couldn't be saved. ${error instanceof Error ? error.message : error}`);

  const handleFile = async (file: File) => {
    setSavedSummary(null);
    setChanges(null);
    const text = await file.text();
    let json: unknown = undefined;
    try {
      json = JSON.parse(text);
    } catch {
      // parseGoodText says what's wrong with it.
    }
    // Inventory Kamera's dates-only file: only the owned dates change.
    const datesFile = json === undefined ? null : readDatesFile(json, (key) => !!getCharacterRarity(key));
    if (datesFile) {
      const count = Object.keys(datesFile.dates).length;
      if (!count) {
        fail("None of the owned dates in this file could be read.", datesWarnings(datesFile.unknown, datesFile.badDays));
        return;
      }
      if (!genshinData) {
        fail("Upload a GOOD export first. Owned dates are added to the characters in it.");
        return;
      }
      setIsSaving(true);
      try {
        await addOwnedDates(datesFile.dates);
        setFileError(null);
        setFileWarnings(datesWarnings(datesFile.unknown, datesFile.badDays));
        setSavedSummary(
          `${datesText(count)} from the Character Archive. Your characters, weapons, artifacts and materials didn't change`
        );
      } catch (error) {
        saveFailed(error);
      } finally {
        setIsSaving(false);
      }
      return;
    }
    const result = json === undefined ? parseGoodText(text) : parseGood(json);
    if (!result.ok) {
      fail(result.error);
      return;
    }
    setIsSaving(true);
    // Compared with the upload being replaced, before it's gone.
    const replaced = genshinData ? { changes: uploadChanges(genshinData, result.data), comparedWith: lastUploadedAt } : null;
    try {
      await save(result.data);
      setFileError(null);
      setFileWarnings(result.warnings);
      const dated = result.data.characters.filter((c) => c.obtained).length;
      setSavedSummary(
        describeCounts(result.data) +
          (dated ? `, with ${datesText(dated)} from the Character Archive` : "") +
          (replaced && noUploadChanges(replaced.changes) ? ". Nothing changed since your last upload" : "")
      );
      setChanges(replaced && !noUploadChanges(replaced.changes) ? replaced : null);
    } catch (error) {
      saveFailed(error);
    } finally {
      setIsSaving(false);
    }
  };

  const errorTitle = fileError ? "Upload failed" : "Couldn't load your data";
  const errorMessage =
    fileError ?? (loadError ? `Your saved data couldn't be opened. ${loadError}` : null);

  if (authError) {
    return (
      <GenshinShell title="Genshin Impact" panel="ground">
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Couldn&apos;t load your account</AlertTitle>
          <AlertDescription>{authError}</AlertDescription>
        </Alert>
      </GenshinShell>
    );
  }

  return (
    <GenshinShell title="Genshin Impact" panel="ground" titleAside={dayOne ? <DayOneSeal day={dayOne} /> : undefined}>
      <div className="space-y-4 mb-6 empty:hidden">
        {migratedFromLocal && (
          <Alert>
            <CheckCircle2 className="h-4 w-4" />
            <AlertTitle>Your data was moved to your account</AlertTitle>
            <AlertDescription>
              Your upload used to be saved only in this browser. It&apos;s now
              saved to your account, so it shows up wherever you log in.
            </AlertDescription>
          </Alert>
        )}
        {savedSummary && (
          <Alert className="fade-up [&>svg]:text-gold">
            <CheckCircle2 className="h-4 w-4" />
            <AlertTitle>Saved</AlertTitle>
            <AlertDescription>{savedSummary}.</AlertDescription>
          </Alert>
        )}
        {changes && (
          <UploadChanges
            changes={changes.changes}
            comparedWith={changes.comparedWith}
            onClose={() => {
              setChanges(null);
              // Keep keyboard focus on the page rather than losing it with the panel.
              document.getElementById("main")?.focus();
            }}
          />
        )}
        {errorMessage && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>{errorTitle}</AlertTitle>
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>
        )}
        {fileWarnings.length > 0 && (
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Uploaded, with warnings</AlertTitle>
            <AlertDescription>
              <ul className="list-disc pl-5">
                {fileWarnings.map((warning) => (
                  <li key={warning}>{warning}</li>
                ))}
              </ul>
            </AlertDescription>
          </Alert>
        )}
      </div>
      {genshinData ? (
        <>
          <div className="mb-6">
            <UploadBar
              onFile={handleFile}
              disabled={isSaving}
              lastUploadedAt={lastUploadedAt}
              actions={<SpreadsheetDownload />}
              splitOnPhone
            />
          </div>
          <Genshin
            data={genshinData}
            showcases={showcases}
            onShowcasesChange={setShowcases}
            showcaseSaveFailed={shownSaveFailed}
            previousBuilds={previousBuilds}
            showcaseOptions={showcaseOptions}
            onShowcaseOptionsChange={setShowcaseOptions}
            travelerElement={travelerElement}
            heading={false}
          />
        </>
      ) : (
        <UploadDropZone
          onFile={handleFile}
          disabled={isSaving}
          onQuickGuide={(button) => {
            guideButton.current = button;
            setGuideOpen(true);
          }}
        />
      )}
      <QuickGuide
        open={guideOpen}
        onOpenChange={setGuideOpen}
        onCloseFocus={() => (guideButton.current ?? document.getElementById("main"))?.focus()}
      />
    </GenshinShell>
  );
}
