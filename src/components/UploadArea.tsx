"use client";

import { useRef, useState } from "react";
import { Upload } from "lucide-react";
import OfflineNote from "@/components/OfflineNote";
import { Button } from "@/components/ui/button";
import { useOfflineLock } from "@/hooks/useOfflineLock";
import { NOT_CONFIRMED } from "@/lib/offline";
import { cn, formatUploadTime } from "@/lib/utils";

interface UploadProps {
  onFile: (file: File) => void;
  /** An upload is being saved */
  disabled?: boolean;
  /** File types the picker offers; defaults to .json */
  accept?: string;
  /** Label for the hidden file input */
  inputLabel?: string;
}

/** Hidden file input plus drag-and-drop handlers shared by both upload styles. Both are off while offline. */
function useFilePicker({ onFile, disabled: saving, accept = ".json,application/json", inputLabel = "Upload a GOOD export (.json)" }: UploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const lock = useOfflineLock();
  const disabled = saving || lock.offline;

  const input = (
    <input
      ref={inputRef}
      type="file"
      accept={accept}
      aria-label={inputLabel}
      className="sr-only"
      tabIndex={-1}
      disabled={disabled}
      onChange={(e) => {
        const file = e.target.files?.[0];
        e.target.value = "";
        if (file) onFile(file);
      }}
    />
  );

  const dropHandlers = {
    onDragOver: (e: React.DragEvent) => {
      e.preventDefault();
      if (!disabled) setDragging(true);
    },
    onDragLeave: () => setDragging(false),
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      setDragging(false);
      const file = e.dataTransfer.files[0];
      if (file && !disabled) onFile(file);
    },
  };

  return {
    input,
    dragging: dragging && !disabled,
    dropHandlers,
    open: () => inputRef.current?.click(),
    lock,
    /** An upload sent just before the connection went isn't stuck: it finishes later. */
    note: <OfflineNote lock={lock}>{saving ? NOT_CONFIRMED : undefined}</OfflineNote>,
    /** Whether to say it's being saved */
    saving: !!saving && !lock.offline,
  };
}

/**
 * Shown before the first upload: a drop zone with export instructions. The
 * text defaults to the GOOD upload's; the Wishes page passes its own.
 */
export function UploadDropZone({
  title = "Drop your Genshin export here",
  format = "GOOD format .json",
  howToTitle = "How do I export my account?",
  howTo = (
    <>
      <li>
        Run <b>Inventory Kamera</b> or <b>Irminsul</b> while Genshin Impact is open.
      </li>
      <li>
        Export in the <b>GOOD</b> format. It saves a .json file.
      </li>
      <li>Drop that file above, or choose it with the link.</li>
    </>
  ),
  ...props
}: UploadProps & { title?: string; format?: React.ReactNode; howToTitle?: string; howTo?: React.ReactNode }) {
  const { input, dragging, dropHandlers, open, lock, note, saving } = useFilePicker(props);

  return (
    <div>
      <div
        {...dropHandlers}
        className={cn(
          "border border-dashed px-4 py-10 text-center transition-colors",
          dragging ? "border-gold bg-accent" : "border-input bg-card"
        )}
      >
        {input}
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-background text-gold ring-1 ring-line">
          <Upload className="h-5 w-5" />
        </div>
        <p className="font-semibold text-foreground">
          {saving ? "Saving to your account..." : title}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          or{" "}
          <button
            type="button"
            onClick={open}
            disabled={saving}
            {...lock.link}
            className="font-medium text-gold underline underline-offset-2 hover:text-foreground disabled:opacity-50"
          >
            choose a file
          </button>{" "}
          · {format}
        </p>
        <div className="flex justify-center">{note}</div>
      </div>
      <details className="mt-3 border border-line bg-card px-4 py-3 text-sm" open>
        <summary className="cursor-pointer font-medium text-foreground">{howToTitle}</summary>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-muted-foreground">{howTo}</ol>
      </details>
    </div>
  );
}

/** Shown once data exists: last upload, counts and a button to upload again. */
export function UploadBar({
  lastUploadedAt,
  info,
  buttonLabel = "Upload new export",
  actions,
  splitOnPhone = false,
  ...props
}: UploadProps & {
  lastUploadedAt: Date | null;
  /** Replaces the "Last uploaded" line */
  info?: React.ReactNode;
  buttonLabel?: string;
  /** More buttons, before the upload one. */
  actions?: React.ReactNode;
  /** On phones, put the buttons on a row of their own in equal parts (the overview's two). */
  splitOnPhone?: boolean;
}) {
  const { input, dragging, dropHandlers, open, lock, note, saving } = useFilePicker(props);

  return (
    <div
      {...dropHandlers}
      className={cn(
        "-m-2 flex flex-wrap items-center justify-between gap-3 border p-2 transition-colors",
        dragging ? "border-gold bg-accent" : "border-transparent"
      )}
    >
      {input}
      <p className="text-sm text-muted-foreground">
        {info ?? (lastUploadedAt && `Last uploaded ${formatUploadTime(lastUploadedAt)}`)}
      </p>
      {/* Still wraps, so below about 360 px the split buttons stack instead of scrolling sideways. */}
      <div className={cn("flex flex-wrap gap-2", splitOnPhone && "w-full sm:w-auto")}>
        {actions}
        <Button
          size="sm"
          variant="outline"
          onClick={open}
          disabled={saving}
          {...lock.control}
          className={cn(splitOnPhone && "flex-1 sm:flex-none")}
        >
          <Upload className="mr-1.5 h-4 w-4" />
          {saving ? "Saving..." : buttonLabel}
        </Button>
      </div>
      {lock.offline && <div className="-mt-2 basis-full">{note}</div>}
    </div>
  );
}
