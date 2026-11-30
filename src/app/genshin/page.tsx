"use client";
import { useAuth } from "@/contexts/AuthContext";
import { useState } from "react";
import Genshin from "@/components/Genshin";
import GenshinShell from "@/components/GenshinShell";
import RequireAuth from "@/components/RequireAuth";
import SpreadsheetDownload from "@/components/SpreadsheetDownload";
import { UploadBar, UploadDropZone } from "@/components/UploadArea";
import UploadChanges from "@/components/UploadChanges";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { useGenshinData } from "@/hooks/useGenshinData";
import { parseGoodText } from "@/lib/genshin/parseGood";
import type { GenshinData } from "@/lib/genshin/types";
import { noUploadChanges, uploadChanges, type UploadChanges as Changes } from "@/lib/genshin/uploadChanges";

export default function GenshinOverviewPage() {
  return (
    <RequireAuth skeleton="dashboard">
      <GenshinOverview />
    </RequireAuth>
  );
}

/** "91 characters, 336 weapons and 1,717 artifacts" */
function describeCounts(data: GenshinData) {
  const n = (count: number, word: string) => `${count.toLocaleString()} ${word}`;
  return `${n(data.characters.length, "characters")}, ${n(data.weapons.length, "weapons")} and ${n(data.artifacts.length, "artifacts")}`;
}

function GenshinOverview() {
  const { error: authError } = useAuth();
  const {
    data: genshinData,
    showcases,
    setShowcases,
    previousBuilds,
    showcaseOptions,
    setShowcaseOptions,
    travelerElement,
    loadError,
    lastUploadedAt,
    migratedFromLocal,
    save,
  } = useGenshinData();
  const [fileError, setFileError] = useState<string | null>(null);
  const [fileWarnings, setFileWarnings] = useState<string[]>([]);
  const [savedSummary, setSavedSummary] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  // What the last upload changed, shown once; null after a first upload or when closed.
  const [changes, setChanges] = useState<{ changes: Changes; comparedWith: Date | null } | null>(null);

  const handleFile = async (file: File) => {
    setSavedSummary(null);
    setChanges(null);
    const result = parseGoodText(await file.text());
    if (!result.ok) {
      setFileError(result.error);
      setFileWarnings([]);
      return;
    }
    setIsSaving(true);
    // Compared with the upload being replaced, before it's gone.
    const replaced = genshinData ? { changes: uploadChanges(genshinData, result.data), comparedWith: lastUploadedAt } : null;
    try {
      await save(result.data);
      setFileError(null);
      setFileWarnings(result.warnings);
      setSavedSummary(
        describeCounts(result.data) +
          (replaced && noUploadChanges(replaced.changes) ? ". Nothing changed since your last upload" : "")
      );
      setChanges(replaced && !noUploadChanges(replaced.changes) ? replaced : null);
    } catch (error) {
      setFileError(
        `Your file was read, but it couldn't be saved. ${error instanceof Error ? error.message : error}`
      );
      setFileWarnings([]);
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
    <GenshinShell title="Genshin Impact" panel="ground">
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
            <AlertTitle>Uploaded with some data skipped</AlertTitle>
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
            previousBuilds={previousBuilds}
            showcaseOptions={showcaseOptions}
            onShowcaseOptionsChange={setShowcaseOptions}
            travelerElement={travelerElement}
            heading={false}
          />
        </>
      ) : (
        <UploadDropZone onFile={handleFile} disabled={isSaving} />
      )}
    </GenshinShell>
  );
}
